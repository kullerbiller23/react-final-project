from decimal import Decimal
from io import BytesIO, StringIO

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from PIL import Image
from rest_framework.test import APITestCase

from catalog.models import Category, Product, Review

User = get_user_model()


class StaffCatalogApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.category = Category.objects.create(name="Книги", slug="books")
        cls.product = Product.objects.create(
            category=cls.category,
            name="Канбан",
            slug="kanban",
            sku="BK-1",
            price=Decimal("990"),
            stock=3,
        )
        cls.buyer = User.objects.create_user("buyer", password="pass12345")
        cls.manager = User.objects.create_user("manager", password="pass12345", is_staff=True)
        call_command("setup_groups", stdout=StringIO())
        cls.manager.groups.add(Group.objects.get(name="Менеджеры магазина"))

    def test_staff_catalog_is_closed_for_anonymous_and_buyer(self):
        self.assertEqual(self.client.get("/api/staff/products/").status_code, 401)
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.get("/api/staff/products/").status_code, 403)
        self.assertEqual(self.client.patch("/api/staff/products/1/", {"stock": 1}).status_code, 403)
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get("/api/staff/products/").status_code, 200)

    def test_manager_creates_and_edits_product_with_photo(self):
        buffer = BytesIO()
        Image.new("RGB", (4, 4), "orange").save(buffer, format="PNG")
        image = SimpleUploadedFile("orange.png", buffer.getvalue(), content_type="image/png")
        self.client.force_authenticate(self.manager)
        response = self.client.post(
            "/api/staff/products/",
            {
                "name": "Новый товар",
                "slug": "new-product",
                "sku": "NEW-1",
                "category": self.category.pk,
                "description": "Описание",
                "price": "1500.00",
                "old_price": "2000.00",
                "stock": 5,
                "is_active": True,
                "image": image,
            },
            format="multipart",
        )
        self.assertEqual(response.status_code, 201, response.data)
        product = Product.objects.get(slug="new-product")
        self.assertTrue(product.image.name.endswith(".png"))
        self.assertTrue(product.image.storage.exists(product.image.name))

        response = self.client.patch(
            f"/api/staff/products/{product.pk}/",
            {"name": "Изменённый товар", "stock": 7},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        product.refresh_from_db()
        self.assertEqual(product.name, "Изменённый товар")
        self.assertEqual(product.stock, 7)

    def test_staff_product_validates_old_price(self):
        self.client.force_authenticate(self.manager)
        response = self.client.patch(
            f"/api/staff/products/{self.product.pk}/", {"old_price": "100.00"}, format="json"
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("old_price", response.data)


class ReviewModerationApiTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.category = Category.objects.create(name="Книги", slug="books")
        cls.product = Product.objects.create(
            category=cls.category,
            name="Канбан",
            slug="kanban",
            sku="BK-1",
            price=Decimal("990"),
            stock=3,
        )
        cls.buyer = User.objects.create_user("buyer", password="pass12345")
        cls.other = User.objects.create_user("other", password="pass12345")
        cls.manager = User.objects.create_user("manager", password="pass12345", is_staff=True)
        call_command("setup_groups", stdout=StringIO())
        cls.manager.groups.add(Group.objects.get(name="Менеджеры магазина"))

    def test_can_review_changes_after_submission(self):
        detail = "/api/catalog/products/kanban/"
        self.assertFalse(self.client.get(detail).data["can_review"])
        self.client.force_authenticate(self.buyer)
        self.assertTrue(self.client.get(detail).data["can_review"])
        response = self.client.post(
            "/api/catalog/products/kanban/reviews/", {"rating": 5, "text": "Отлично"}
        )
        self.assertEqual(response.status_code, 201)
        review = Review.objects.get(author=self.buyer)
        self.assertFalse(review.is_published)
        self.assertEqual(review.moderation_status, Review.Moderation.PENDING)
        self.assertFalse(self.client.get(detail).data["can_review"])
        listed = self.client.get("/api/catalog/products/kanban/reviews/").data
        self.assertEqual(listed["count"], 0)

    def test_moderator_approves_or_rejects_pending_review(self):
        self.client.force_authenticate(self.buyer)
        first = self.client.post(
            "/api/catalog/products/kanban/reviews/", {"rating": 5, "text": "Первый"}
        ).data
        self.client.force_authenticate(self.other)
        second = self.client.post(
            "/api/catalog/products/kanban/reviews/", {"rating": 2, "text": "Второй"}
        ).data

        staff_url = "/api/staff/reviews/"
        self.client.force_authenticate(self.buyer)
        self.assertEqual(self.client.get(staff_url).status_code, 403)
        self.client.force_authenticate(self.manager)
        pending = self.client.get(staff_url)
        self.assertEqual(pending.status_code, 200)
        self.assertEqual({row["id"] for row in pending.data}, {first["id"], second["id"]})

        approved = self.client.post(f"{staff_url}{first['id']}/approve/")
        self.assertEqual(approved.status_code, 200)
        rejected = self.client.post(f"{staff_url}{second['id']}/reject/")
        self.assertEqual(rejected.status_code, 200)
        self.assertEqual(self.client.get(staff_url).data, [])

        public = self.client.get("/api/catalog/products/kanban/reviews/").data
        self.assertEqual([row["id"] for row in public["results"]], [first["id"]])
        product = self.client.get("/api/catalog/products/kanban/").data
        self.assertEqual(product["reviews_count"], 1)
        self.assertEqual(product["rating"], 5.0)

    def test_public_reviews_are_paginated_five_per_page(self):
        for index in range(7):
            author = User.objects.create_user(f"reader{index}", password="pass12345")
            Review.objects.create(
                product=self.product, author=author, rating=5, text=f"Отзыв {index}"
            )
        first = self.client.get("/api/catalog/products/kanban/reviews/?page=1")
        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.data["count"], 7)
        self.assertEqual(len(first.data["results"]), 5)
        self.assertIsNotNone(first.data["next"])
        second = self.client.get("/api/catalog/products/kanban/reviews/?page=2")
        self.assertEqual(len(second.data["results"]), 2)

    def test_cors_exposes_catalog_to_vite_origin(self):
        response = self.client.get("/api/catalog/products/", HTTP_ORIGIN="http://localhost:5173")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers["Access-Control-Allow-Origin"], "http://localhost:5173")

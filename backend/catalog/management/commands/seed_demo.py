from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction

from catalog.models import Product, Review

User = get_user_model()


class Command(BaseCommand):
    help = "Создаёт демо-каталог, пользователей buyer/manager и очередь отзывов (идемпотентно)"

    @transaction.atomic
    def handle(self, *args, **options):
        call_command("seed_catalog", images=True, stdout=self.stdout)
        call_command("setup_groups", stdout=self.stdout)

        buyer, _ = User.objects.get_or_create(
            username="buyer",
            defaults={"email": "buyer@example.com", "first_name": "Анна", "last_name": "Смирнова"},
        )
        buyer.email = buyer.email or "buyer@example.com"
        buyer.is_staff = False
        buyer.is_superuser = False
        buyer.set_password("buyer12345")
        buyer.save()

        manager, _ = User.objects.get_or_create(
            username="manager",
            defaults={
                "email": "manager@example.com",
                "first_name": "Мария",
                "last_name": "Иванова",
            },
        )
        manager.email = manager.email or "manager@example.com"
        manager.is_staff = True
        manager.is_superuser = False
        manager.set_password("manager12345")
        manager.save()
        manager.groups.add(Group.objects.get(name="Менеджеры магазина"))

        products = list(Product.objects.order_by("id")[:3])
        if products:
            # Семь одобренных отзывов на первом товаре: в пагинации видно «Показать ещё».
            for index in range(1, 8):
                reader, _ = User.objects.get_or_create(
                    username=f"reader{index}",
                    defaults={"email": f"reader{index}@example.com"},
                )
                reader.set_unusable_password()
                reader.save(update_fields=["password"])
                Review.objects.get_or_create(
                    product=products[0],
                    author=reader,
                    defaults={
                        "rating": 5 if index % 2 else 4,
                        "text": f"Демонстрационный отзыв покупателя №{index}.",
                        "is_published": True,
                        "moderation_status": Review.Moderation.APPROVED,
                    },
                )
        for index, product in enumerate(products, start=1):
            reviewer, _ = User.objects.get_or_create(
                username=f"reviewer{index}",
                defaults={"email": f"reviewer{index}@example.com"},
            )
            reviewer.set_password(f"reviewer{index}12345")
            reviewer.save()
            Review.objects.get_or_create(
                product=product,
                author=reviewer,
                defaults={
                    "rating": 4 if index != 2 else 5,
                    "text": "Демонстрационный отзыв для очереди модерации.",
                    "is_published": False,
                    "moderation_status": Review.Moderation.PENDING,
                },
            )

        self.stdout.write(
            self.style.SUCCESS(
                "Демо-данные готовы: каталог, менеджер, покупатель и отзывы на модерации. "
                "buyer/buyer12345, manager/manager12345"
            )
        )

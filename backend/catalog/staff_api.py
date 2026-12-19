from drf_spectacular.utils import extend_schema
from rest_framework import permissions, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.permissions import IsManager

from .models import Category, Product, Review
from .serializers import (
    ModerationReviewSerializer,
    StaffCategorySerializer,
    StaffProductSerializer,
)

staff_permissions = [permissions.IsAuthenticated, IsManager]


class StaffProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.select_related("category").order_by("name")
    serializer_class = StaffProductSerializer
    permission_classes = staff_permissions
    pagination_class = None


class StaffCategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.select_related("parent").order_by("name")
    serializer_class = StaffCategorySerializer
    permission_classes = staff_permissions
    pagination_class = None


class ReviewModerationViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Review.objects.filter(moderation_status=Review.Moderation.PENDING).select_related(
        "product", "author"
    )
    serializer_class = ModerationReviewSerializer
    permission_classes = staff_permissions
    pagination_class = None

    @extend_schema(request=None, responses=ModerationReviewSerializer)
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        review = self.get_object()
        review.approve()
        return Response(ModerationReviewSerializer(review).data)

    @extend_schema(request=None, responses=ModerationReviewSerializer)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        review = self.get_object()
        review.reject()
        return Response(ModerationReviewSerializer(review).data)

from rest_framework.routers import DefaultRouter

from .staff_api import ReviewModerationViewSet, StaffCategoryViewSet, StaffProductViewSet

router = DefaultRouter()
router.register("products", StaffProductViewSet, basename="staff-product")
router.register("categories", StaffCategoryViewSet, basename="staff-category")
router.register("reviews", ReviewModerationViewSet, basename="staff-review")

urlpatterns = router.urls

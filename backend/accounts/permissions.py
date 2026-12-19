from rest_framework.permissions import BasePermission


class IsManager(BasePermission):
    """Доступ к рабочему месту персонала: право менять заказы магазина."""

    message = "Доступ только для персонала магазина."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.has_perm("orders.change_order")
        )

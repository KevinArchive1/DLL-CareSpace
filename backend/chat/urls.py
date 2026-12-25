from django.urls import path

from .views import MarkMessagesReadView, MessageListCreateView

urlpatterns = [
    path(
        "appointments/<int:appointment_id>/messages/",
        MessageListCreateView.as_view(),
        name="chat-messages",
    ),
    path(
        "appointments/<int:appointment_id>/messages/read/",
        MarkMessagesReadView.as_view(),
        name="chat-messages-read",
    ),
]

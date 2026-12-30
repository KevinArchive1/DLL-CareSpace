from django.urls import path

from .views import (
    MarkMessagesReadView,
    MessageListCreateView,
    TypingView,
    UnreadMessagesView,
)

urlpatterns = [
    path(
        "appointments/messages-unread/",
        UnreadMessagesView.as_view(),
        name="chat-unread",
    ),
    path(
        "appointments/<int:appointment_id>/messages/",
        MessageListCreateView.as_view(),
        name="chat-messages",
    ),
    path(
        "appointments/<int:appointment_id>/messages/typing/",
        TypingView.as_view(),
        name="chat-typing",
    ),
    path(
        "appointments/<int:appointment_id>/messages/read/",
        MarkMessagesReadView.as_view(),
        name="chat-messages-read",
    ),
]

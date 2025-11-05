from django.urls import path
from . import views

urlpatterns = [
    path('rooms/', views.ChatRoomView.as_view(), name='chat_rooms'),
    path('rooms/<str:username>/', views.ChatRoomView.as_view(), name='create_chat_room'),
    path('messages/<int:room_id>/', views.MessageView.as_view(), name='room_messages'),
    path('messages/<int:room_id>/read/', views.mark_messages_as_read, name='mark_messages_read'),
]
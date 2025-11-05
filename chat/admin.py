from django.contrib import admin
from .models import ChatRoom, Message, ChatLock

@admin.register(ChatRoom)
class ChatRoomAdmin(admin.ModelAdmin):
    list_display = ('id', 'user1', 'user2', 'created_at', 'updated_at')
    list_filter = ('created_at', 'updated_at')
    search_fields = ('user1__username', 'user2__username')

@admin.register(Message)
class MessageAdmin(admin.ModelAdmin):
    list_display = ('id', 'chat_room', 'sender', 'content', 'timestamp', 'read')
    list_filter = ('timestamp', 'read')
    search_fields = ('content', 'sender__username')

@admin.register(ChatLock)
class ChatLockAdmin(admin.ModelAdmin):
    list_display = ('chat_room',)
    search_fields = ('chat_room__user1__username', 'chat_room__user2__username')
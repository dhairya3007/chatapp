from rest_framework import serializers
from .models import ChatRoom, Message, ChatLock
from users.serializers import UserSerializer

class MessageSerializer(serializers.ModelSerializer):
    sender = UserSerializer(read_only=True)
    
    class Meta:
        model = Message
        fields = ('id', 'chat_room', 'sender', 'content', 'timestamp', 'read')

class ChatRoomSerializer(serializers.ModelSerializer):
    user1 = UserSerializer(read_only=True)
    user2 = UserSerializer(read_only=True)
    other_user = serializers.SerializerMethodField()
    last_message = serializers.SerializerMethodField()
    unread_count = serializers.SerializerMethodField()
    
    class Meta:
        model = ChatRoom
        fields = ('id', 'user1', 'user2', 'other_user', 'last_message', 'unread_count', 'created_at', 'updated_at')
    
    def get_other_user(self, obj):
        request = self.context.get('request')
        if request and request.user:
            return UserSerializer(obj.get_other_user(request.user)).data
        return None
    
    def get_last_message(self, obj):
        last_message = obj.messages.last()
        if last_message:
            return MessageSerializer(last_message).data
        return None
    
    def get_unread_count(self, obj):
        request = self.context.get('request')
        if request and request.user:
            return obj.messages.filter(read=False).exclude(sender=request.user).count()
        return 0

class ChatLockSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatLock
        fields = ('chat_room', 'password_hash', 'salt')
from django.db import models
from django.contrib.auth.models import User

class ChatRoom(models.Model):
    user1 = models.ForeignKey(User, related_name='chat_rooms1', on_delete=models.CASCADE)
    user2 = models.ForeignKey(User, related_name='chat_rooms2', on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        unique_together = ('user1', 'user2')
        ordering = ['-updated_at']
    
    def __str__(self):
        return f"Chat between {self.user1} and {self.user2}"
    
    def get_other_user(self, user):
        """Get the other user in the chat room"""
        if user == self.user1:
            return self.user2
        return self.user1

class Message(models.Model):
    chat_room = models.ForeignKey(ChatRoom, related_name='messages', on_delete=models.CASCADE)
    sender = models.ForeignKey(User, on_delete=models.CASCADE)
    content = models.TextField()  # We'll encrypt this later in Phase 4
    timestamp = models.DateTimeField(auto_now_add=True)
    read = models.BooleanField(default=False)
    
    class Meta:
        ordering = ['timestamp']
    
    def __str__(self):
        return f"{self.sender}: {self.content[:20]}..."

class ChatLock(models.Model):
    chat_room = models.OneToOneField(ChatRoom, on_delete=models.CASCADE, related_name='lock')
    password_hash = models.BinaryField(blank=True, null=True)  # Hash of per-chat password
    salt = models.BinaryField(blank=True, null=True)  # Salt for password hashing
    
    def __str__(self):
        return f"Lock for {self.chat_room}"
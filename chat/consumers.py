import json
from channels.generic.websocket import AsyncWebsocketConsumer
from channels.db import database_sync_to_async
from django.contrib.auth.models import AnonymousUser
from .models import ChatRoom, Message, User

class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.room_id = self.scope['url_route']['kwargs']['room_id']
        self.room_group_name = f'chat_{self.room_id}'

        # Check if user is authenticated and can access the room
        if self.scope['user'] == AnonymousUser():
            await self.close()
            return

        if not await self.is_user_in_room():
            await self.close()
            return

        await self.channel_layer.group_add(
            self.room_group_name,
            self.channel_name
        )
        await self.accept()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(
            self.room_group_name,
            self.channel_name
        )

    async def receive(self, text_data):
        data = json.loads(text_data)
        message_type = data.get('type')

        if message_type == 'chat_message':
            content = data['content']
            sender = self.scope['user']

            # Save message to database
            message = await self.save_message(content, sender)

            # Send message to room group
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'chat_message',
                    'message_id': message.id,
                    'content': content,
                    'sender': sender.username,
                    'sender_id': sender.id,
                    'timestamp': message.timestamp.isoformat(),
                }
            )
        elif message_type == 'typing':
            await self.channel_layer.group_send(
                self.room_group_name,
                {
                    'type': 'typing',
                    'user': self.scope['user'].username,
                    'is_typing': data['is_typing']
                }
            )
        elif message_type == 'read_receipt':
            await self.mark_messages_as_read(data['message_ids'])

    async def chat_message(self, event):
        await self.send(text_data=json.dumps({
            'type': 'chat_message',
            'message_id': event['message_id'],
            'content': event['content'],
            'sender': event['sender'],
            'sender_id': event['sender_id'],
            'timestamp': event['timestamp'],
        }))

    async def typing(self, event):
        await self.send(text_data=json.dumps({
            'type': 'typing',
            'user': event['user'],
            'is_typing': event['is_typing']
        }))

    @database_sync_to_async
    def is_user_in_room(self):
        try:
            room = ChatRoom.objects.get(id=self.room_id)
            return self.scope['user'] in [room.user1, room.user2]
        except ChatRoom.DoesNotExist:
            return False

    @database_sync_to_async
    def save_message(self, content, sender):
        room = ChatRoom.objects.get(id=self.room_id)
        message = Message.objects.create(
            chat_room=room,
            sender=sender,
            content=content
        )
        return message

    @database_sync_to_async
    def mark_messages_as_read(self, message_ids):
        Message.objects.filter(id__in=message_ids, read=False).update(read=True)
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.views import APIView
from django.db.models import Q
from .models import ChatRoom, Message
from .serializers import ChatRoomSerializer, MessageSerializer
from users.models import User

class ChatRoomView(APIView):
    def get(self, request):
        rooms = ChatRoom.objects.filter(
            Q(user1=request.user) | Q(user2=request.user)
        )
        serializer = ChatRoomSerializer(rooms, many=True, context={'request': request})
        return Response(serializer.data)
    
    def post(self, request, username):
        try:
            other_user = User.objects.get(username=username)
            
            # Check if room already exists
            room = ChatRoom.objects.filter(
                Q(user1=request.user, user2=other_user) |
                Q(user1=other_user, user2=request.user)
            ).first()
            
            if not room:
                room = ChatRoom.objects.create(user1=request.user, user2=other_user)
            
            serializer = ChatRoomSerializer(room, context={'request': request})
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

class MessageView(APIView):
    def get(self, request, room_id):
        try:
            room = ChatRoom.objects.get(
                Q(id=room_id) & (Q(user1=request.user) | Q(user2=request.user))
            )
            messages = room.messages.all()
            serializer = MessageSerializer(messages, many=True)
            return Response(serializer.data)
        except ChatRoom.DoesNotExist:
            return Response({'error': 'Chat room not found'}, status=status.HTTP_404_NOT_FOUND)

@api_view(['POST'])
def mark_messages_as_read(request, room_id):
    try:
        room = ChatRoom.objects.get(
            Q(id=room_id) & (Q(user1=request.user) | Q(user2=request.user))
        )
        # Mark all unread messages from the other user as read
        other_user = room.get_other_user(request.user)
        unread_messages = Message.objects.filter(
            chat_room=room, 
            sender=other_user, 
            read=False
        )
        unread_messages.update(read=True)
        
        return Response({'marked_read': unread_messages.count()})
    except ChatRoom.DoesNotExist:
        return Response({'error': 'Chat room not found'}, status=status.HTTP_404_NOT_FOUND)
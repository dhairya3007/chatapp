from rest_framework import status, permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView
from django.contrib.auth import login, authenticate, logout
from django.contrib.auth.models import User
from .models import Profile, Follow
from .serializers import UserRegistrationSerializer, UserSerializer, ProfileSerializer, FollowSerializer

class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = UserRegistrationSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            login(request, user)
            return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        user = authenticate(username=username, password=password)
        if user:
            login(request, user)
            return Response(UserSerializer(user).data)
        return Response({'error': 'Invalid credentials'}, status=status.HTTP_401_UNAUTHORIZED)

class LogoutView(APIView):
    def post(self, request):
        logout(request)
        return Response({'message': 'Successfully logged out'})

class ProfileView(APIView):
    def get(self, request):
        profile = request.user.profile
        serializer = ProfileSerializer(profile)
        return Response(serializer.data)

class CurrentUserView(APIView):
    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)
class FollowView(APIView):
    def post(self, request, username):
        try:
            user_to_follow = User.objects.get(username=username)
            if user_to_follow == request.user:
                return Response({'error': 'Cannot follow yourself'}, status=status.HTTP_400_BAD_REQUEST)
            
            follow, created = Follow.objects.get_or_create(
                follower=request.user,
                following=user_to_follow
            )
            if created:
                serializer = FollowSerializer(follow)
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            return Response({'error': 'Already following'}, status=status.HTTP_400_BAD_REQUEST)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)
    
    def delete(self, request, username):
        try:
            user_to_unfollow = User.objects.get(username=username)
            follow = Follow.objects.filter(follower=request.user, following=user_to_unfollow)
            if follow.exists():
                follow.delete()
                return Response(status=status.HTTP_204_NO_CONTENT)
            return Response({'error': 'Not following'}, status=status.HTTP_400_BAD_REQUEST)
        except User.DoesNotExist:
            return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

@api_view(['GET'])
def check_mutual_follow(request, username):
    try:
        other_user = User.objects.get(username=username)
        is_following = Follow.objects.filter(follower=request.user, following=other_user).exists()
        is_followed_by = Follow.objects.filter(follower=other_user, following=request.user).exists()
        is_mutual = is_following and is_followed_by
        return Response({'is_mutual': is_mutual})
    except User.DoesNotExist:
        return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

@api_view(['GET'])
def user_search(request):
    query = request.GET.get('q', '')
    if query:
        users = User.objects.filter(username__icontains=query)[:10]
        serializer = UserSerializer(users, many=True)
        return Response(serializer.data)
    return Response([])
@api_view(['GET'])
def followers_list(request, username):
    try:
        user = User.objects.get(username=username)
        followers = Follow.objects.filter(following=user).select_related('follower')
        serializer = FollowSerializer(followers, many=True)
        return Response(serializer.data)
    except User.DoesNotExist:
        return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

@api_view(['GET'])
def following_list(request, username):
    try:
        user = User.objects.get(username=username)
        following = Follow.objects.filter(follower=user).select_related('following')
        serializer = FollowSerializer(following, many=True)
        return Response(serializer.data)
    except User.DoesNotExist:
        return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)

@api_view(['GET'])
def user_detail(request, username):
    try:
        user = User.objects.get(username=username)
        profile = user.profile
        user_data = UserSerializer(user).data
        profile_data = ProfileSerializer(profile).data
        
        # Add follow status
        is_following = Follow.objects.filter(
            follower=request.user, 
            following=user
        ).exists()
        
        is_followed_by = Follow.objects.filter(
            follower=user, 
            following=request.user
        ).exists()
        
        response_data = {
            **user_data,
            **profile_data,
            'is_following': is_following,
            'is_followed_by': is_followed_by,
            'is_mutual': is_following and is_followed_by
        }
        
        return Response(response_data)
    except User.DoesNotExist:
        return Response({'error': 'User not found'}, status=status.HTTP_404_NOT_FOUND)
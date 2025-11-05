from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Profile, Follow

class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    selfie = serializers.FileField(write_only=True)
    
    class Meta:
        model = User
        fields = ('username', 'email', 'password', 'selfie')
    
    def create(self, validated_data):
        selfie = validated_data.pop('selfie')
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password']
        )
        # Create profile with selfie
        Profile.objects.create(user=user, selfie=selfie, is_verified=True)
        return user

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'last_name')

class ProfileSerializer(serializers.ModelSerializer):
    user = UserSerializer(read_only=True)
    followers_count = serializers.SerializerMethodField()
    following_count = serializers.SerializerMethodField()
    
    class Meta:
        model = Profile
        fields = ('id', 'user', 'selfie', 'avatar', 'bio', 'is_verified', 
                 'followers_count', 'following_count', 'created_at')
    
    def get_followers_count(self, obj):
        return Follow.objects.filter(following=obj.user).count()
    
    def get_following_count(self, obj):
        return Follow.objects.filter(follower=obj.user).count()
class FollowSerializer(serializers.ModelSerializer):
    follower = UserSerializer(read_only=True)
    following = UserSerializer(read_only=True)
    
    class Meta:
        model = Follow
        fields = ('id', 'follower', 'following', 'created_at')
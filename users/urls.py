from django.urls import path
from . import views

urlpatterns = [
    path('register/', views.RegisterView.as_view(), name='register'),
    path('login/', views.LoginView.as_view(), name='login'),
    path('logout/', views.LogoutView.as_view(), name='logout'),
    path('profile/', views.ProfileView.as_view(), name='profile'),
    path('me/', views.CurrentUserView.as_view(), name='current_user'),
    path('follow/<str:username>/', views.FollowView.as_view(), name='follow'),
    path('check-mutual-follow/<str:username>/', views.check_mutual_follow, name='check_mutual_follow'),
    path('search/', views.user_search, name='user_search'),
    # Add these new endpoints
    path('<str:username>/', views.user_detail, name='user_detail'),
    path('<str:username>/followers/', views.followers_list, name='followers_list'),
    path('<str:username>/following/', views.following_list, name='following_list'),
]
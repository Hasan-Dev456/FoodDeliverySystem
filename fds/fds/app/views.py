from django.shortcuts import render,redirect
from django.contrib.auth import login
from django.contrib.auth.forms import UserCreationForm



def home(request):
    return render(request, 'home.html')

def register(request):
    form = UserCreationForm(request.Post or None)
    if form.is_valid():
         login(request,form.save())
         return redirect('home')
    return render(request,register.html, {'form':form})
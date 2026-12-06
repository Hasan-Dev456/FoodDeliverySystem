from django.shortcuts import render,redirect
from django.contrib.auth.decorators import login_required
from django.contrib.auth import login
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.views import LoginView
from django.urls import reverse


@login_required
def home(request):
    return render(request, 'home.html')

def register(request):
    form = UserCreationForm(request.POST or None)
    if form.is_valid():
         login(request,form.save())
         return redirect('home')
    return render(request, 'register.html', {'form': form})

class CustomLoginView(LoginView):
    template_name = 'login.html'
    redirect_authenticated_user = True
    def get_success_url(self):
        if self.request.user.is_staff:
            return reverse('admin:index')
        return super().get_success_url()
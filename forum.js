// Wait until the page is fully loaded
window.addEventListener("DOMContentLoaded", () => {
    // Get form containers
    const loginForm = document.getElementById("login-form");
    const registerForm = document.getElementById("register-form");
  
    // Get toggle links
    const showRegister = document.getElementById("show-register");
    const showLogin = document.getElementById("show-login");
  
    // Show registration form, hide login
    if (showRegister) {
      showRegister.addEventListener("click", () => {
        loginForm.classList.add("hidden");
        registerForm.classList.remove("hidden");
      });
    }
  
    // Show login form, hide registration
    if (showLogin) {
      showLogin.addEventListener("click", () => {
        registerForm.classList.add("hidden");
        loginForm.classList.remove("hidden");
      });
    }
  });
# Backend API Tests for Cart Compass
# Tests: Health check, Auth endpoints

import pytest
import requests

class TestHealth:
    """Health check endpoint test"""

    def test_health_check(self, api_client, base_url):
        """Test health endpoint returns 200"""
        response = api_client.get(f"{base_url}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "ok"
        assert "timestamp" in data


class TestAuth:
    """Authentication endpoint tests"""

    def test_login_customer_success(self, api_client, base_url):
        """Test customer login with valid credentials"""
        response = api_client.post(f"{base_url}/api/auth/login", json={
            "email": "customer@demo.com",
            "password": "demo123"
        })
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert "user" in data
        assert data["user"]["email"] == "customer@demo.com"
        assert data["user"]["role"] == "customer"

    def test_login_vendor_success(self, api_client, base_url):
        """Test vendor login with valid credentials"""
        response = api_client.post(f"{base_url}/api/auth/login", json={
            "email": "sharma.momos@demo.com",
            "password": "demo123"
        })
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert "user" in data
        assert data["user"]["email"] == "sharma.momos@demo.com"
        assert data["user"]["role"] == "vendor"

    def test_login_invalid_credentials(self, api_client, base_url):
        """Test login with invalid password"""
        response = api_client.post(f"{base_url}/api/auth/login", json={
            "email": "customer@demo.com",
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        assert "detail" in response.json()

    def test_login_nonexistent_user(self, api_client, base_url):
        """Test login with non-existent email"""
        response = api_client.post(f"{base_url}/api/auth/login", json={
            "email": "nonexistent@demo.com",
            "password": "demo123"
        })
        assert response.status_code == 401

    def test_register_new_customer(self, api_client, base_url):
        """Test registering a new customer"""
        import uuid
        email = f"TEST_customer_{uuid.uuid4().hex[:8]}@test.com"
        response = api_client.post(f"{base_url}/api/auth/register", json={
            "name": "Test Customer",
            "email": email,
            "password": "testpass123",
            "role": "customer"
        })
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert "user" in data
        assert data["user"]["email"] == email.lower()
        assert data["user"]["role"] == "customer"

    def test_register_duplicate_email(self, api_client, base_url):
        """Test registering with existing email"""
        response = api_client.post(f"{base_url}/api/auth/register", json={
            "name": "Duplicate User",
            "email": "customer@demo.com",
            "password": "testpass123",
            "role": "customer"
        })
        assert response.status_code == 400
        assert "already registered" in response.json()["detail"].lower()

    def test_get_me_authenticated(self, api_client, base_url, customer_token):
        """Test /auth/me with valid token"""
        response = api_client.get(
            f"{base_url}/api/auth/me",
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["email"] == "customer@demo.com"
        assert "password_hash" not in data

    def test_get_me_unauthenticated(self, api_client, base_url):
        """Test /auth/me without token"""
        response = api_client.get(f"{base_url}/api/auth/me")
        assert response.status_code == 401

    def test_logout(self, api_client, base_url):
        """Test logout endpoint"""
        response = api_client.post(f"{base_url}/api/auth/logout")
        assert response.status_code == 200
        assert "message" in response.json()

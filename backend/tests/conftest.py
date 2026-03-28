import pytest
import requests
import os

@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session

@pytest.fixture
def base_url():
    """Base URL from environment"""
    url = os.environ.get('EXPO_PUBLIC_BACKEND_URL', '').rstrip('/')
    if not url:
        pytest.fail("EXPO_PUBLIC_BACKEND_URL not set in environment")
    return url

@pytest.fixture
def customer_token(api_client, base_url):
    """Login as customer and return token"""
    response = api_client.post(f"{base_url}/api/auth/login", json={
        "email": "customer@demo.com",
        "password": "demo123"
    })
    if response.status_code != 200:
        pytest.skip(f"Customer login failed: {response.status_code}")
    return response.json()["token"]

@pytest.fixture
def vendor_token(api_client, base_url):
    """Login as vendor and return token"""
    response = api_client.post(f"{base_url}/api/auth/login", json={
        "email": "sharma.momos@demo.com",
        "password": "demo123"
    })
    if response.status_code != 200:
        pytest.skip(f"Vendor login failed: {response.status_code}")
    return response.json()["token"]

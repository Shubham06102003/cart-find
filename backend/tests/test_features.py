# Backend API Tests for Cart Compass
# Tests: Search, Menu, Reviews, Favorites

import pytest
import requests
import uuid

class TestSearch:
    """Search endpoint tests"""

    def test_search_momos(self, api_client, base_url):
        """Test searching for 'momos'"""
        response = api_client.get(f"{base_url}/api/search?q=momos")
        assert response.status_code == 200
        data = response.json()
        assert "vendors" in data
        assert "menu_items" in data
        # Should find Sharma Ji Momos vendor and momos menu items
        assert len(data["vendors"]) > 0 or len(data["menu_items"]) > 0

    def test_search_empty_query(self, api_client, base_url):
        """Test search with empty query"""
        response = api_client.get(f"{base_url}/api/search?q=")
        assert response.status_code == 200
        data = response.json()
        assert data["vendors"] == []
        assert data["menu_items"] == []

    def test_search_no_results(self, api_client, base_url):
        """Test search with query that returns no results"""
        response = api_client.get(f"{base_url}/api/search?q=xyznonexistent123")
        assert response.status_code == 200
        data = response.json()
        assert len(data["vendors"]) == 0
        assert len(data["menu_items"]) == 0


class TestMenu:
    """Menu management endpoint tests"""

    def test_get_vendor_menu(self, api_client, base_url):
        """Test getting vendor menu"""
        # Get a vendor ID first
        vendors_response = api_client.get(f"{base_url}/api/vendors/nearby?lat=28.6139&lng=77.2090&radius=10")
        vendor_id = vendors_response.json()[0]["vendor_id"]

        response = api_client.get(f"{base_url}/api/vendors/{vendor_id}/menu")
        assert response.status_code == 200
        menu = response.json()
        assert isinstance(menu, list)

    def test_add_menu_item_as_vendor(self, api_client, base_url, vendor_token):
        """Test vendor adding a menu item"""
        # Get vendor profile to get vendor_id
        profile_response = api_client.get(
            f"{base_url}/api/vendors/my-profile",
            headers={"Authorization": f"Bearer {vendor_token}"}
        )
        vendor_id = profile_response.json()["vendor_id"]

        # Add menu item
        response = api_client.post(
            f"{base_url}/api/vendors/{vendor_id}/menu",
            headers={"Authorization": f"Bearer {vendor_token}"},
            json={
                "name": f"TEST_Item_{uuid.uuid4().hex[:8]}",
                "price": 99.99,
                "category": "test",
                "is_veg": True,
                "description": "Test menu item"
            }
        )
        assert response.status_code == 200
        item = response.json()
        assert "item_id" in item
        assert item["name"].startswith("TEST_Item_")
        assert item["price"] == 99.99

    def test_add_menu_item_as_customer(self, api_client, base_url, customer_token):
        """Test customer trying to add menu item (should fail)"""
        # Get a vendor ID
        vendors_response = api_client.get(f"{base_url}/api/vendors/nearby?lat=28.6139&lng=77.2090&radius=10")
        vendor_id = vendors_response.json()[0]["vendor_id"]

        response = api_client.post(
            f"{base_url}/api/vendors/{vendor_id}/menu",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "name": "Unauthorized Item",
                "price": 50,
                "category": "test",
                "is_veg": True
            }
        )
        assert response.status_code == 404


class TestReviews:
    """Review endpoint tests"""

    def test_get_vendor_reviews(self, api_client, base_url):
        """Test getting vendor reviews"""
        # Get a vendor ID
        vendors_response = api_client.get(f"{base_url}/api/vendors/nearby?lat=28.6139&lng=77.2090&radius=10")
        vendor_id = vendors_response.json()[0]["vendor_id"]

        response = api_client.get(f"{base_url}/api/vendors/{vendor_id}/reviews")
        assert response.status_code == 200
        reviews = response.json()
        assert isinstance(reviews, list)

    def test_add_review_as_customer(self, api_client, base_url, customer_token):
        """Test customer adding a review"""
        # Get a vendor ID
        vendors_response = api_client.get(f"{base_url}/api/vendors/nearby?lat=28.6139&lng=77.2090&radius=10")
        vendor_id = vendors_response.json()[0]["vendor_id"]

        response = api_client.post(
            f"{base_url}/api/vendors/{vendor_id}/reviews",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "rating": 5,
                "comment": "TEST_Great food! Excellent service."
            }
        )
        assert response.status_code == 200
        assert "message" in response.json()

    def test_add_review_invalid_vendor(self, api_client, base_url, customer_token):
        """Test adding review to non-existent vendor"""
        response = api_client.post(
            f"{base_url}/api/vendors/invalid_vendor_id/reviews",
            headers={"Authorization": f"Bearer {customer_token}"},
            json={
                "rating": 5,
                "comment": "Test review"
            }
        )
        assert response.status_code == 404


class TestFavorites:
    """Favorites endpoint tests"""

    def test_get_favorites_empty(self, api_client, base_url):
        """Test getting favorites for new user"""
        # Register a new user
        email = f"TEST_fav_{uuid.uuid4().hex[:8]}@test.com"
        register_response = api_client.post(f"{base_url}/api/auth/register", json={
            "name": "Test User",
            "email": email,
            "password": "testpass123",
            "role": "customer"
        })
        token = register_response.json()["token"]

        response = api_client.get(
            f"{base_url}/api/favorites",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert response.status_code == 200
        favorites = response.json()
        assert isinstance(favorites, list)
        assert len(favorites) == 0

    def test_toggle_favorite(self, api_client, base_url, customer_token):
        """Test toggling favorite on/off"""
        # Get a vendor ID
        vendors_response = api_client.get(f"{base_url}/api/vendors/nearby?lat=28.6139&lng=77.2090&radius=10")
        vendor_id = vendors_response.json()[0]["vendor_id"]

        # Add to favorites
        response1 = api_client.post(
            f"{base_url}/api/favorites/{vendor_id}",
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        assert response1.status_code == 200
        assert response1.json()["favorited"] == True

        # Remove from favorites
        response2 = api_client.post(
            f"{base_url}/api/favorites/{vendor_id}",
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        assert response2.status_code == 200
        assert response2.json()["favorited"] == False

    def test_check_favorite_status(self, api_client, base_url, customer_token):
        """Test checking if vendor is favorited"""
        # Get a vendor ID
        vendors_response = api_client.get(f"{base_url}/api/vendors/nearby?lat=28.6139&lng=77.2090&radius=10")
        vendor_id = vendors_response.json()[0]["vendor_id"]

        # Check favorite status
        response = api_client.get(
            f"{base_url}/api/favorites/check/{vendor_id}",
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "favorited" in data
        assert isinstance(data["favorited"], bool)

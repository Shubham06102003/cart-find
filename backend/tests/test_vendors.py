# Backend API Tests for Cart Compass
# Tests: Vendor endpoints (nearby, all, detail, my-profile)

import pytest
import requests

class TestVendors:
    """Vendor endpoint tests"""

    def test_get_nearby_vendors(self, api_client, base_url):
        """Test getting nearby vendors"""
        response = api_client.get(f"{base_url}/api/vendors/nearby?lat=28.6139&lng=77.2090&radius=10")
        assert response.status_code == 200
        vendors = response.json()
        assert isinstance(vendors, list)
        assert len(vendors) > 0
        # Verify vendor structure
        vendor = vendors[0]
        assert "vendor_id" in vendor
        assert "name" in vendor
        assert "latitude" in vendor
        assert "longitude" in vendor
        assert "distance_km" in vendor
        assert "is_active" in vendor

    def test_get_all_vendors(self, api_client, base_url):
        """Test getting all active vendors"""
        response = api_client.get(f"{base_url}/api/vendors/all")
        assert response.status_code == 200
        vendors = response.json()
        assert isinstance(vendors, list)
        assert len(vendors) > 0
        # All should be active
        for vendor in vendors:
            assert vendor["is_active"] == True

    def test_get_vendor_detail(self, api_client, base_url):
        """Test getting vendor detail with menu and reviews"""
        # First get a vendor ID
        vendors_response = api_client.get(f"{base_url}/api/vendors/nearby?lat=28.6139&lng=77.2090&radius=10")
        vendors = vendors_response.json()
        vendor_id = vendors[0]["vendor_id"]

        # Get vendor detail
        response = api_client.get(f"{base_url}/api/vendors/{vendor_id}")
        assert response.status_code == 200
        vendor = response.json()
        assert vendor["vendor_id"] == vendor_id
        assert "menu" in vendor
        assert "reviews" in vendor
        assert isinstance(vendor["menu"], list)
        assert isinstance(vendor["reviews"], list)

    def test_get_vendor_detail_invalid_id(self, api_client, base_url):
        """Test getting vendor with invalid ID"""
        response = api_client.get(f"{base_url}/api/vendors/invalid_vendor_id")
        assert response.status_code == 404

    def test_get_my_vendor_profile_as_vendor(self, api_client, base_url, vendor_token):
        """Test vendor getting their own profile"""
        response = api_client.get(
            f"{base_url}/api/vendors/my-profile",
            headers={"Authorization": f"Bearer {vendor_token}"}
        )
        assert response.status_code == 200
        vendor = response.json()
        assert "vendor_id" in vendor
        assert "name" in vendor
        assert "is_active" in vendor

    def test_get_my_vendor_profile_as_customer(self, api_client, base_url, customer_token):
        """Test customer trying to get vendor profile (should fail)"""
        response = api_client.get(
            f"{base_url}/api/vendors/my-profile",
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        assert response.status_code == 404

    def test_toggle_vendor_active_status(self, api_client, base_url, vendor_token):
        """Test vendor toggling active/inactive status"""
        # Get current status
        profile_response = api_client.get(
            f"{base_url}/api/vendors/my-profile",
            headers={"Authorization": f"Bearer {vendor_token}"}
        )
        current_status = profile_response.json()["is_active"]

        # Toggle status
        response = api_client.post(
            f"{base_url}/api/vendors/toggle-active",
            headers={"Authorization": f"Bearer {vendor_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["is_active"] == (not current_status)

        # Toggle back
        response2 = api_client.post(
            f"{base_url}/api/vendors/toggle-active",
            headers={"Authorization": f"Bearer {vendor_token}"}
        )
        assert response2.status_code == 200
        assert response2.json()["is_active"] == current_status

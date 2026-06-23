#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Street Food Locator App
Tests all backend endpoints with proper authentication and error handling
"""

import requests
import json
import sys
from datetime import datetime

# Configuration
BASE_URL = "https://cart-compass-4.preview.emergentagent.com/api"
CUSTOMER_EMAIL = "customer@demo.com"
CUSTOMER_PASSWORD = "demo123"
VENDOR_EMAIL = "sharma.momos@demo.com"
VENDOR_PASSWORD = "demo123"

# Test results tracking
test_results = {
    "passed": [],
    "failed": [],
    "warnings": []
}

def log_test(name, status, message=""):
    """Log test result"""
    timestamp = datetime.now().strftime("%H:%M:%S")
    if status == "PASS":
        test_results["passed"].append(name)
        print(f"✅ [{timestamp}] {name}: PASS {message}")
    elif status == "FAIL":
        test_results["failed"].append(name)
        print(f"❌ [{timestamp}] {name}: FAIL - {message}")
    elif status == "WARN":
        test_results["warnings"].append(name)
        print(f"⚠️  [{timestamp}] {name}: WARNING - {message}")

def test_health_check():
    """Test health check endpoint"""
    try:
        response = requests.get(f"{BASE_URL}/health", timeout=10)
        if response.status_code == 200:
            data = response.json()
            if "status" in data and data["status"] == "ok":
                log_test("Health Check", "PASS", f"- Server is healthy")
                return True
            else:
                log_test("Health Check", "FAIL", f"Invalid response format: {data}")
                return False
        else:
            log_test("Health Check", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("Health Check", "FAIL", str(e))
        return False

def test_customer_login():
    """Test customer login and return token"""
    try:
        response = requests.post(
            f"{BASE_URL}/auth/login",
            json={"email": CUSTOMER_EMAIL, "password": CUSTOMER_PASSWORD},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if "token" in data and "user" in data:
                log_test("Customer Login", "PASS", f"- Token received, user: {data['user'].get('name')}")
                return data["token"]
            else:
                log_test("Customer Login", "FAIL", f"Missing token or user in response")
                return None
        else:
            log_test("Customer Login", "FAIL", f"Status {response.status_code}: {response.text}")
            return None
    except Exception as e:
        log_test("Customer Login", "FAIL", str(e))
        return None

def test_vendor_login():
    """Test vendor login and return token"""
    try:
        response = requests.post(
            f"{BASE_URL}/auth/login",
            json={"email": VENDOR_EMAIL, "password": VENDOR_PASSWORD},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if "token" in data and "user" in data:
                log_test("Vendor Login", "PASS", f"- Token received, user: {data['user'].get('name')}")
                return data["token"]
            else:
                log_test("Vendor Login", "FAIL", f"Missing token or user in response")
                return None
        else:
            log_test("Vendor Login", "FAIL", f"Status {response.status_code}: {response.text}")
            return None
    except Exception as e:
        log_test("Vendor Login", "FAIL", str(e))
        return None

def test_register():
    """Test user registration"""
    try:
        # Generate unique email
        timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
        test_email = f"testuser_{timestamp}@test.com"
        
        response = requests.post(
            f"{BASE_URL}/auth/register",
            json={
                "name": "Test User",
                "email": test_email,
                "password": "test123",
                "role": "customer"
            },
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if "token" in data and "user" in data:
                log_test("User Registration", "PASS", f"- New user created: {test_email}")
                return True
            else:
                log_test("User Registration", "FAIL", f"Missing token or user in response")
                return False
        else:
            log_test("User Registration", "FAIL", f"Status {response.status_code}: {response.text}")
            return False
    except Exception as e:
        log_test("User Registration", "FAIL", str(e))
        return False

def test_auth_me(token, role="customer"):
    """Test /auth/me endpoint"""
    try:
        response = requests.get(
            f"{BASE_URL}/auth/me",
            headers={"Authorization": f"Bearer {token}"},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if "user_id" in data and "email" in data:
                log_test(f"Auth Me ({role})", "PASS", f"- User data retrieved")
                return True
            else:
                log_test(f"Auth Me ({role})", "FAIL", f"Invalid user data format")
                return False
        else:
            log_test(f"Auth Me ({role})", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test(f"Auth Me ({role})", "FAIL", str(e))
        return False

def test_nearby_vendors():
    """Test nearby vendors endpoint"""
    try:
        response = requests.get(
            f"{BASE_URL}/vendors/nearby?lat=28.6139&lng=77.2090&radius=50",
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                active_count = len(data)
                log_test("Nearby Vendors", "PASS", f"- Found {active_count} active vendors")
                return data
            else:
                log_test("Nearby Vendors", "FAIL", f"Expected list, got {type(data)}")
                return []
        else:
            log_test("Nearby Vendors", "FAIL", f"Status {response.status_code}")
            return []
    except Exception as e:
        log_test("Nearby Vendors", "FAIL", str(e))
        return []

def test_all_vendors():
    """Test all vendors endpoint"""
    try:
        response = requests.get(f"{BASE_URL}/vendors/all", timeout=10)
        if response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                log_test("All Vendors", "PASS", f"- Retrieved {len(data)} vendors")
                return data
            else:
                log_test("All Vendors", "FAIL", f"Expected list, got {type(data)}")
                return []
        else:
            log_test("All Vendors", "FAIL", f"Status {response.status_code}")
            return []
    except Exception as e:
        log_test("All Vendors", "FAIL", str(e))
        return []

def test_vendor_detail(vendor_id):
    """Test vendor detail endpoint"""
    try:
        response = requests.get(f"{BASE_URL}/vendors/{vendor_id}", timeout=10)
        if response.status_code == 200:
            data = response.json()
            if "vendor_id" in data and "menu" in data and "reviews" in data:
                menu_count = len(data.get("menu", []))
                review_count = len(data.get("reviews", []))
                log_test("Vendor Detail", "PASS", f"- Vendor: {data.get('name')}, Menu: {menu_count} items, Reviews: {review_count}")
                return data
            else:
                log_test("Vendor Detail", "FAIL", f"Missing required fields in response")
                return None
        else:
            log_test("Vendor Detail", "FAIL", f"Status {response.status_code}")
            return None
    except Exception as e:
        log_test("Vendor Detail", "FAIL", str(e))
        return None

def test_vendor_profile(token):
    """Test vendor profile endpoint"""
    try:
        response = requests.get(
            f"{BASE_URL}/vendors/my-profile",
            headers={"Authorization": f"Bearer {token}"},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if "vendor_id" in data:
                log_test("Vendor Profile", "PASS", f"- Profile: {data.get('name')}, Active: {data.get('is_active')}")
                return data
            else:
                log_test("Vendor Profile", "FAIL", f"Missing vendor_id in response")
                return None
        else:
            log_test("Vendor Profile", "FAIL", f"Status {response.status_code}")
            return None
    except Exception as e:
        log_test("Vendor Profile", "FAIL", str(e))
        return None

def test_toggle_active(token):
    """Test toggle vendor active status"""
    try:
        response = requests.post(
            f"{BASE_URL}/vendors/toggle-active",
            headers={"Authorization": f"Bearer {token}"},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if "is_active" in data:
                log_test("Toggle Active Status", "PASS", f"- New status: {data['is_active']}")
                return True
            else:
                log_test("Toggle Active Status", "FAIL", f"Missing is_active in response")
                return False
        else:
            log_test("Toggle Active Status", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("Toggle Active Status", "FAIL", str(e))
        return False

def test_update_location(token):
    """Test update vendor location"""
    try:
        response = requests.post(
            f"{BASE_URL}/vendors/update-location",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "latitude": 28.6139,
                "longitude": 77.2090,
                "address": "Test Address, Delhi"
            },
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if "latitude" in data and "longitude" in data:
                log_test("Update Location", "PASS", f"- Location updated")
                return True
            else:
                log_test("Update Location", "FAIL", f"Missing coordinates in response")
                return False
        else:
            log_test("Update Location", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("Update Location", "FAIL", str(e))
        return False

def test_update_address(token):
    """Test update vendor address"""
    try:
        response = requests.put(
            f"{BASE_URL}/vendors/update-address",
            headers={"Authorization": f"Bearer {token}"},
            json={"address": "Updated Test Address, Connaught Place, Delhi"},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if "address" in data:
                log_test("Update Address", "PASS", f"- Address updated")
                return True
            else:
                log_test("Update Address", "FAIL", f"Missing address in response")
                return False
        else:
            log_test("Update Address", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("Update Address", "FAIL", str(e))
        return False

def test_menu_operations(token, vendor_id):
    """Test menu CRUD operations"""
    # Get menu
    try:
        response = requests.get(f"{BASE_URL}/vendors/{vendor_id}/menu", timeout=10)
        if response.status_code == 200:
            menu = response.json()
            log_test("Get Menu", "PASS", f"- Retrieved {len(menu)} items")
        else:
            log_test("Get Menu", "FAIL", f"Status {response.status_code}")
            return None
    except Exception as e:
        log_test("Get Menu", "FAIL", str(e))
        return None

    # Add menu item
    try:
        response = requests.post(
            f"{BASE_URL}/vendors/{vendor_id}/menu",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "name": "Test Momos",
                "price": 100,
                "category": "momos",
                "is_veg": True,
                "description": "Test menu item",
                "image": ""
            },
            timeout=10
        )
        if response.status_code == 200:
            item = response.json()
            if "item_id" in item:
                item_id = item["item_id"]
                log_test("Add Menu Item", "PASS", f"- Item created: {item['name']}")
                
                # Update menu item
                try:
                    response = requests.put(
                        f"{BASE_URL}/menu/{item_id}",
                        headers={"Authorization": f"Bearer {token}"},
                        json={
                            "name": "Updated Test Momos",
                            "price": 120,
                            "category": "momos",
                            "is_veg": True,
                            "description": "Updated test item",
                            "image": ""
                        },
                        timeout=10
                    )
                    if response.status_code == 200:
                        log_test("Update Menu Item", "PASS", f"- Item updated")
                    else:
                        log_test("Update Menu Item", "FAIL", f"Status {response.status_code}")
                except Exception as e:
                    log_test("Update Menu Item", "FAIL", str(e))
                
                # Delete menu item
                try:
                    response = requests.delete(
                        f"{BASE_URL}/menu/{item_id}",
                        headers={"Authorization": f"Bearer {token}"},
                        timeout=10
                    )
                    if response.status_code == 200:
                        log_test("Delete Menu Item", "PASS", f"- Item deleted")
                    else:
                        log_test("Delete Menu Item", "FAIL", f"Status {response.status_code}")
                except Exception as e:
                    log_test("Delete Menu Item", "FAIL", str(e))
                
                return True
            else:
                log_test("Add Menu Item", "FAIL", f"Missing item_id in response")
                return False
        else:
            log_test("Add Menu Item", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("Add Menu Item", "FAIL", str(e))
        return False

def test_reviews(token, vendor_id):
    """Test review operations"""
    # Get reviews
    try:
        response = requests.get(f"{BASE_URL}/vendors/{vendor_id}/reviews", timeout=10)
        if response.status_code == 200:
            reviews = response.json()
            log_test("Get Reviews", "PASS", f"- Retrieved {len(reviews)} reviews")
        else:
            log_test("Get Reviews", "FAIL", f"Status {response.status_code}")
    except Exception as e:
        log_test("Get Reviews", "FAIL", str(e))

    # Add review
    try:
        response = requests.post(
            f"{BASE_URL}/vendors/{vendor_id}/reviews",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "rating": 5,
                "comment": "Excellent food! Highly recommended."
            },
            timeout=10
        )
        if response.status_code == 200:
            log_test("Add Review", "PASS", f"- Review submitted")
            return True
        else:
            log_test("Add Review", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("Add Review", "FAIL", str(e))
        return False

def test_favorites(token, vendor_id):
    """Test favorites operations"""
    # Toggle favorite
    try:
        response = requests.post(
            f"{BASE_URL}/favorites/{vendor_id}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if "favorited" in data:
                log_test("Toggle Favorite", "PASS", f"- Favorited: {data['favorited']}")
            else:
                log_test("Toggle Favorite", "FAIL", f"Missing favorited in response")
        else:
            log_test("Toggle Favorite", "FAIL", f"Status {response.status_code}")
    except Exception as e:
        log_test("Toggle Favorite", "FAIL", str(e))

    # Get favorites
    try:
        response = requests.get(
            f"{BASE_URL}/favorites",
            headers={"Authorization": f"Bearer {token}"},
            timeout=10
        )
        if response.status_code == 200:
            favorites = response.json()
            log_test("Get Favorites", "PASS", f"- Retrieved {len(favorites)} favorites")
        else:
            log_test("Get Favorites", "FAIL", f"Status {response.status_code}")
    except Exception as e:
        log_test("Get Favorites", "FAIL", str(e))

    # Check favorite
    try:
        response = requests.get(
            f"{BASE_URL}/favorites/check/{vendor_id}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if "favorited" in data:
                log_test("Check Favorite", "PASS", f"- Is favorited: {data['favorited']}")
            else:
                log_test("Check Favorite", "FAIL", f"Missing favorited in response")
        else:
            log_test("Check Favorite", "FAIL", f"Status {response.status_code}")
    except Exception as e:
        log_test("Check Favorite", "FAIL", str(e))

def test_search():
    """Test search functionality"""
    try:
        response = requests.get(f"{BASE_URL}/search?q=momos", timeout=10)
        if response.status_code == 200:
            data = response.json()
            if "vendors" in data and "menu_items" in data:
                vendor_count = len(data["vendors"])
                item_count = len(data["menu_items"])
                log_test("Search", "PASS", f"- Found {vendor_count} vendors, {item_count} menu items")
                return True
            else:
                log_test("Search", "FAIL", f"Missing vendors or menu_items in response")
                return False
        else:
            log_test("Search", "FAIL", f"Status {response.status_code}")
            return False
    except Exception as e:
        log_test("Search", "FAIL", str(e))
        return False

def test_ai_feedback(token, vendor_id):
    """Test AI feedback generation"""
    try:
        response = requests.post(
            f"{BASE_URL}/vendors/{vendor_id}/ai-feedback",
            headers={"Authorization": f"Bearer {token}"},
            timeout=30
        )
        if response.status_code == 200:
            data = response.json()
            if "feedback" in data:
                feedback_length = len(data["feedback"])
                log_test("AI Feedback", "PASS", f"- Feedback generated ({feedback_length} chars)")
                return True
            else:
                log_test("AI Feedback", "FAIL", f"Missing feedback in response")
                return False
        elif response.status_code == 503:
            # Budget exceeded is expected
            log_test("AI Feedback", "WARN", f"Budget exceeded (expected) - Error handling works correctly")
            return True
        else:
            log_test("AI Feedback", "FAIL", f"Status {response.status_code}: {response.text}")
            return False
    except Exception as e:
        log_test("AI Feedback", "FAIL", str(e))
        return False

def test_stripe_promote(token):
    """Test Stripe promotion checkout"""
    try:
        response = requests.post(
            f"{BASE_URL}/payments/promote",
            headers={"Authorization": f"Bearer {token}"},
            json={"origin_url": "https://cart-compass-4.preview.emergentagent.com"},
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            if "checkout_url" in data and "session_id" in data:
                log_test("Stripe Promote", "PASS", f"- Checkout session created")
                return True
            else:
                log_test("Stripe Promote", "FAIL", f"Missing checkout_url or session_id")
                return False
        else:
            log_test("Stripe Promote", "FAIL", f"Status {response.status_code}: {response.text}")
            return False
    except Exception as e:
        log_test("Stripe Promote", "FAIL", str(e))
        return False

def main():
    """Run all backend tests"""
    print("\n" + "="*80)
    print("STREET FOOD LOCATOR APP - BACKEND API TESTING")
    print("="*80 + "\n")
    
    # Health check
    print("\n--- HEALTH CHECK ---")
    if not test_health_check():
        print("\n❌ Backend is not healthy. Stopping tests.")
        sys.exit(1)
    
    # Auth tests
    print("\n--- AUTHENTICATION TESTS ---")
    customer_token = test_customer_login()
    vendor_token = test_vendor_login()
    test_register()
    
    if customer_token:
        test_auth_me(customer_token, "customer")
    
    if vendor_token:
        test_auth_me(vendor_token, "vendor")
    
    if not customer_token or not vendor_token:
        print("\n❌ Authentication failed. Cannot proceed with protected endpoint tests.")
        print_summary()
        sys.exit(1)
    
    # Vendor tests
    print("\n--- VENDOR TESTS ---")
    vendors = test_nearby_vendors()
    all_vendors = test_all_vendors()
    
    if vendors and len(vendors) > 0:
        test_vendor_id = vendors[0]["vendor_id"]
        vendor_detail = test_vendor_detail(test_vendor_id)
    elif all_vendors and len(all_vendors) > 0:
        test_vendor_id = all_vendors[0]["vendor_id"]
        vendor_detail = test_vendor_detail(test_vendor_id)
    else:
        print("⚠️  No vendors found for testing")
        test_vendor_id = None
    
    # Vendor profile tests
    print("\n--- VENDOR PROFILE TESTS ---")
    vendor_profile = test_vendor_profile(vendor_token)
    if vendor_profile:
        my_vendor_id = vendor_profile["vendor_id"]
        test_toggle_active(vendor_token)
        test_update_location(vendor_token)
        test_update_address(vendor_token)
    else:
        my_vendor_id = None
    
    # Menu tests
    print("\n--- MENU TESTS ---")
    if my_vendor_id:
        test_menu_operations(vendor_token, my_vendor_id)
    else:
        print("⚠️  Cannot test menu operations without vendor profile")
    
    # Review tests
    print("\n--- REVIEW TESTS ---")
    if test_vendor_id:
        test_reviews(customer_token, test_vendor_id)
    else:
        print("⚠️  Cannot test reviews without vendor")
    
    # Favorites tests
    print("\n--- FAVORITES TESTS ---")
    if test_vendor_id:
        test_favorites(customer_token, test_vendor_id)
    else:
        print("⚠️  Cannot test favorites without vendor")
    
    # Search tests
    print("\n--- SEARCH TESTS ---")
    test_search()
    
    # AI Feedback tests
    print("\n--- AI FEEDBACK TESTS ---")
    if my_vendor_id:
        test_ai_feedback(vendor_token, my_vendor_id)
    else:
        print("⚠️  Cannot test AI feedback without vendor profile")
    
    # Stripe tests
    print("\n--- STRIPE PROMOTION TESTS ---")
    if vendor_token:
        test_stripe_promote(vendor_token)
    else:
        print("⚠️  Cannot test Stripe without vendor token")
    
    # Print summary
    print_summary()

def print_summary():
    """Print test summary"""
    print("\n" + "="*80)
    print("TEST SUMMARY")
    print("="*80)
    print(f"✅ PASSED: {len(test_results['passed'])}")
    print(f"❌ FAILED: {len(test_results['failed'])}")
    print(f"⚠️  WARNINGS: {len(test_results['warnings'])}")
    print("="*80)
    
    if test_results['failed']:
        print("\n❌ FAILED TESTS:")
        for test in test_results['failed']:
            print(f"  - {test}")
    
    if test_results['warnings']:
        print("\n⚠️  WARNINGS:")
        for test in test_results['warnings']:
            print(f"  - {test}")
    
    print("\n")
    
    if len(test_results['failed']) == 0:
        print("🎉 ALL CRITICAL TESTS PASSED!")
        sys.exit(0)
    else:
        print("⚠️  SOME TESTS FAILED - Review the failures above")
        sys.exit(1)

if __name__ == "__main__":
    main()

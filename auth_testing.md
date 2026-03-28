# Auth Testing Playbook

## Test Credentials
- Customer: customer@demo.com / demo123
- Vendor: sharma.momos@demo.com / demo123

## Backend API Tests
```bash
# Login
curl -X POST http://localhost:8001/api/auth/login -H "Content-Type: application/json" -d '{"email":"customer@demo.com","password":"demo123"}'

# Get me (use token from login)
curl -H "Authorization: Bearer TOKEN" http://localhost:8001/api/auth/me

# Nearby vendors
curl "http://localhost:8001/api/vendors/nearby?lat=28.6139&lng=77.2090&radius=10"

# Search
curl "http://localhost:8001/api/search?q=momos"
```

## Browser Testing
1. Set auth cookie/token and navigate to the app
2. Verify login/register flow
3. Verify vendor list loads
4. Verify vendor detail page
5. Verify favorites toggle
6. Verify search functionality
7. Verify vendor mode toggle

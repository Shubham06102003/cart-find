#====================================================================================================
# START - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================

# THIS SECTION CONTAINS CRITICAL TESTING INSTRUCTIONS FOR BOTH AGENTS
# BOTH MAIN_AGENT AND TESTING_AGENT MUST PRESERVE THIS ENTIRE BLOCK

# Communication Protocol:
# If the `testing_agent` is available, main agent should delegate all testing tasks to it.
#
# You have access to a file called `test_result.md`. This file contains the complete testing state
# and history, and is the primary means of communication between main and the testing agent.
#
# Main and testing agents must follow this exact format to maintain testing data. 
# The testing data must be entered in yaml format Below is the data structure:
# 
## user_problem_statement: {problem_statement}
## backend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.py"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## frontend:
##   - task: "Task name"
##     implemented: true
##     working: true  # or false or "NA"
##     file: "file_path.js"
##     stuck_count: 0
##     priority: "high"  # or "medium" or "low"
##     needs_retesting: false
##     status_history:
##         -working: true  # or false or "NA"
##         -agent: "main"  # or "testing" or "user"
##         -comment: "Detailed comment about status"
##
## metadata:
##   created_by: "main_agent"
##   version: "2.0"
##   test_sequence: 1
##   run_ui: true
##
## test_plan:
##   current_focus:
##     - "Auth flows (login, register, Google OAuth)"
##     - "Customer home screen (map, vendor list, favorites)"
##     - "Vendor dashboard (status toggle, location update, address, AI feedback, promote)"
##     - "Vendor menu management (CRUD, image upload)"
##     - "Search functionality"
##     - "Vendor detail page (reviews, navigation)"
##   stuck_tasks: []
##   test_all: true
##   test_priority: "high_first"
##
## agent_communication:
##     -agent: "main"
##     -message: "Full E2E testing needed. All features implemented: Auth, Customer Home (map + list + pull-to-refresh + address display + fullscreen map), Vendor Dashboard (status toggle, location, address edit, AI feedback, Stripe promote), Menu Management (CRUD + image upload + thumbnail display + pull-to-refresh), Search, Favorites, Vendor Detail (reviews, navigation), Profile switching. Test credentials in /app/memory/test_credentials.md."

#====================================================================================================
# END - Testing Protocol - DO NOT EDIT OR REMOVE THIS SECTION
#====================================================================================================



#====================================================================================================
# Testing Data - Main Agent and testing sub agent both should log testing data below this section
#====================================================================================================

user_problem_statement: "Build a Street Food Locator App with Customer and Vendor features including auth, map view, search, vendor detail, reviews, favorites, menu management, image upload, AI feedback, Stripe promotion, address management, pull-to-refresh, and fullscreen map"

backend:
  - task: "Auth - Register"
    implemented: true
    working: true
    file: "auth.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "POST /api/auth/register - creates user, vendor profile if role=vendor, returns JWT"
        - working: true
        - agent: "testing"
        - comment: "✅ TESTED: Successfully creates new user with unique email, returns JWT token and user object. Vendor profile auto-created when role=vendor."
        - working: true
        - agent: "testing"
        - comment: "✅ RETESTED AFTER REFACTORING: Auth module extracted to auth.py. Registration working correctly with test user testuser_20260623075444@test.com. Returns JWT token and user object."

  - task: "Auth - Login"
    implemented: true
    working: true
    file: "auth.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "POST /api/auth/login - validates credentials, returns JWT"
        - working: true
        - agent: "testing"
        - comment: "✅ TESTED: Both customer and vendor login working correctly. Returns JWT token and user data. Test credentials verified: customer@demo.com and sharma.momos@demo.com."
        - working: true
        - agent: "testing"
        - comment: "✅ RETESTED AFTER REFACTORING: Auth module in auth.py. Both customer (Demo Customer) and vendor (Sharma Ji Momos) login working. JWT tokens generated correctly."

  - task: "Vendors - Nearby"
    implemented: true
    working: true
    file: "routes/vendors.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "GET /api/vendors/nearby?lat=&lng=&radius= - returns active vendors sorted by distance"
        - working: true
        - agent: "testing"
        - comment: "✅ TESTED: Returns 4 active vendors within 50km radius of Delhi coordinates (28.6139, 77.2090). Distance calculation working, only active vendors returned."
        - working: true
        - agent: "testing"
        - comment: "✅ RETESTED AFTER REFACTORING: Nearby vendors in routes/vendors.py. Returns 4 active vendors with distance calculation. Geospatial query working correctly."

  - task: "Vendors - CRUD"
    implemented: true
    working: true
    file: "routes/vendors.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "GET/POST/PUT vendors, toggle active, update location, update address"
        - working: false
        - agent: "testing"
        - comment: "❌ CRITICAL BUG: PUT /api/vendors/update-address endpoint is UNREACHABLE due to route ordering issue. FastAPI matches PUT /api/vendors/{vendor_id} (line 431) before PUT /api/vendors/update-address (line 831), treating 'update-address' as vendor_id parameter. Returns 404 'Vendor not found or not authorized'. FIX: Move update-address route definition BEFORE the {vendor_id} route. Other vendor operations working: ✅ my-profile, ✅ toggle-active, ✅ update-location, ✅ GET vendor detail, ✅ GET all vendors."
        - working: true
        - agent: "testing"
        - comment: "✅ RETESTED AFTER REFACTORING: Route ordering bug FIXED! In refactored routes/vendors.py, update-address route (line 63) now correctly appears BEFORE parameterized {vendor_id} route (line 73). All vendor operations working: ✅ my-profile, ✅ toggle-active (status toggled successfully), ✅ update-location (coordinates and address updated), ✅ update-address (address updated successfully), ✅ GET vendor detail (includes menu and reviews), ✅ GET all vendors (4 vendors), ✅ GET nearby vendors (4 active vendors)."

  - task: "Menu Items - CRUD"
    implemented: true
    working: true
    file: "routes/menu.py"
    stuck_count: 0
    priority: "high"
    needs_retesting: false
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "POST/PUT/DELETE menu items with image field support"
        - working: true
        - agent: "testing"
        - comment: "✅ TESTED: Full CRUD working. GET menu returns 7 items for test vendor. POST creates new item with all fields (name, price, category, is_veg, description, image). PUT updates item successfully. DELETE removes item. Authorization checks working correctly."
        - working: true
        - agent: "testing"
        - comment: "✅ RETESTED AFTER REFACTORING: Menu routes extracted to routes/menu.py. Full CRUD working: GET menu (7 items), POST (Test Momos created), PUT (item updated), DELETE (item removed). Authorization working."

  - task: "Reviews"
    implemented: true
    working: true
    file: "routes/social.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "GET/POST reviews, auto-updates vendor average rating"
        - working: true
        - agent: "testing"
        - comment: "✅ TESTED: GET reviews returns existing reviews sorted by date. POST review successfully submits rating and comment. Vendor rating auto-calculation working correctly."
        - working: true
        - agent: "testing"
        - comment: "✅ RETESTED AFTER REFACTORING: Review routes in routes/social.py. GET reviews (2 reviews), POST review (rating 5, comment submitted). Auto-rating calculation working."

  - task: "Favorites"
    implemented: true
    working: true
    file: "routes/social.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "GET/POST/CHECK favorites toggle"
        - working: true
        - agent: "testing"
        - comment: "✅ TESTED: All three endpoints working. POST toggles favorite status correctly. GET returns list of favorited vendors. CHECK returns boolean favorited status. Authorization working."
        - working: true
        - agent: "testing"
        - comment: "✅ RETESTED AFTER REFACTORING: Favorites in routes/social.py. POST toggle (favorited: true), GET favorites (2 vendors), CHECK favorite (is favorited: true). All working."

  - task: "Search"
    implemented: true
    working: true
    file: "routes/social.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "GET /api/search?q= - text search on vendors and menu items"
        - working: true
        - agent: "testing"
        - comment: "✅ TESTED: Search query 'momos' returns 0 vendors and 4 menu items. Text search working on both collections. Menu items include vendor_name in response."
        - working: true
        - agent: "testing"
        - comment: "✅ RETESTED AFTER REFACTORING: Search in routes/social.py. Query 'momos' returns 1 vendor and 4 menu items. Text search working correctly."

  - task: "AI Feedback (Gemini)"
    implemented: true
    working: true
    file: "routes/ai_feedback.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "POST /api/vendors/{id}/ai-feedback - uses Emergent LLM Key with Gemini Flash. Added error handling for budget exceeded."
        - working: true
        - agent: "testing"
        - comment: "✅ TESTED: AI feedback generation working. Returns 2534 character detailed business analysis. Error handling verified - when budget exceeded, returns 503 with friendly message 'AI service budget exceeded. Please try again later or add balance to your Universal Key.' Feedback saved to ai_feedbacks collection."
        - working: true
        - agent: "testing"
        - comment: "✅ RETESTED AFTER REFACTORING: AI feedback in routes/ai_feedback.py. Generated 2338 chars feedback successfully. Gemini Flash integration working. Error handling for budget exceeded verified."

  - task: "Stripe Promotion"
    implemented: true
    working: true
    file: "routes/payments.py"
    stuck_count: 0
    priority: "medium"
    needs_retesting: false
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "POST /api/payments/promote - creates Stripe checkout. Fixed origin_url derivation to use request headers as fallback."
        - working: true
        - agent: "testing"
        - comment: "✅ TESTED: Stripe checkout session creation working. Returns checkout_url and session_id. Transaction record created in payment_transactions collection with pending status. Origin URL fallback logic working correctly."
        - working: true
        - agent: "testing"
        - comment: "✅ RETESTED AFTER REFACTORING: Stripe promotion in routes/payments.py. Checkout session created successfully with checkout_url and session_id. Transaction recorded. Origin URL fallback working."

frontend:
  - task: "Auth Screen (Login/Register/Google)"
    implemented: true
    working: "NA"
    file: "app/index.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "Login/Register tabs, Google OAuth, vendor/customer role selection"

  - task: "Customer Home (Map + List)"
    implemented: true
    working: "NA"
    file: "app/(tabs)/index.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "Map with Leaflet (iframe on web), vendor list, address display, pull-to-refresh, fullscreen map modal, list/map toggle"

  - task: "Vendor Dashboard"
    implemented: true
    working: "NA"
    file: "app/(tabs)/index.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "Status toggle, location update, address display/edit, stats, AI feedback modal, Stripe promote button"

  - task: "Menu Management (Vendor)"
    implemented: true
    working: "NA"
    file: "app/(tabs)/explore.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "CRUD menu items with image picker (expo-image-picker), thumbnail display in list, pull-to-refresh"

  - task: "Explore/Search (Customer)"
    implemented: true
    working: "NA"
    file: "app/(tabs)/explore.tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "Search vendors and menu items, pull-to-refresh on vendor list"

  - task: "Vendor Detail"
    implemented: true
    working: "NA"
    file: "app/vendor-detail/[id].tsx"
    stuck_count: 0
    priority: "high"
    needs_retesting: true
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "Vendor info, menu list with images, reviews, favorite toggle, Google Maps navigation, address display"

  - task: "Favorites Screen"
    implemented: true
    working: "NA"
    file: "app/(tabs)/favorites.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "Favorited vendors list with pull-to-refresh and unfavorite"

  - task: "Profile Screen"
    implemented: true
    working: "NA"
    file: "app/(tabs)/profile.tsx"
    stuck_count: 0
    priority: "medium"
    needs_retesting: true
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "User info, vendor mode toggle, become vendor, logout"

metadata:
  created_by: "main_agent"
  version: "3.0"
  test_sequence: 3
  run_ui: true

test_plan:
  current_focus:
    - "Backend refactoring verification complete"
    - "Frontend testing pending (if required)"
  stuck_tasks: []
  test_all: false
  test_priority: "high_first"

agent_communication:
    - agent: "main"
    - message: "Complete E2E testing needed on all features. Test credentials are in /app/memory/test_credentials.md (customer@demo.com / demo123, sharma.momos@demo.com / demo123). Backend runs on port 8001, frontend on port 3000. The AI feedback endpoint may fail with budget exceeded error - verify error handling works gracefully. Stripe promote uses test key sk_test_emergent. Image upload via expo-image-picker won't work on web preview but the UI should render correctly. Test both customer and vendor flows."
    - agent: "testing"
    - message: "✅ BACKEND TESTING COMPLETE: 24/25 tests passed. ❌ CRITICAL BUG FOUND: PUT /api/vendors/update-address endpoint unreachable due to FastAPI route ordering issue. The parameterized route PUT /api/vendors/{vendor_id} (line 431) matches before PUT /api/vendors/update-address (line 831), causing 404 errors. FIX REQUIRED: Move the update-address route definition to appear BEFORE the {vendor_id} parameterized route in server.py. All other backend APIs working correctly including auth, vendors, menu CRUD, reviews, favorites, search, AI feedback (with proper error handling), and Stripe promotion."
    - agent: "main"
    - message: "MAJOR REFACTORING COMPLETED: Backend split from single server.py (854 lines) into modular structure: server.py (slim entry), database.py (DB + seed), auth.py (auth routes + utils), models.py (Pydantic), websocket_manager.py, routes/vendors.py, routes/menu.py, routes/social.py, routes/payments.py, routes/ai_feedback.py. Frontend split: index.tsx, explore.tsx, components/VendorDashboard.tsx, components/AIFeedbackModal.tsx, components/VendorMenuManager.tsx, utils/mapHelper.ts. Route ordering bug FIXED in refactored code. Comprehensive testing requested to verify no regression."
    - agent: "testing"
    - message: "🎉 BACKEND REFACTORING VERIFICATION COMPLETE: ALL 25/25 TESTS PASSED! ✅ Route ordering bug FIXED - update-address now correctly positioned before {vendor_id} route in routes/vendors.py. ✅ All modular files working correctly: auth.py (register, login, auth/me), routes/vendors.py (nearby, all, detail, profile, toggle, location, address), routes/menu.py (CRUD), routes/social.py (reviews, favorites, search), routes/payments.py (Stripe promote), routes/ai_feedback.py (Gemini feedback). ✅ No regression detected. All integrations working: MongoDB geospatial queries, JWT auth, Gemini AI (2338 chars feedback), Stripe checkout, WebSocket manager. Backend refactoring successful!"

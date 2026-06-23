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
    file: "server.py"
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

  - task: "Auth - Login"
    implemented: true
    working: true
    file: "server.py"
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

  - task: "Vendors - Nearby"
    implemented: true
    working: true
    file: "server.py"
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

  - task: "Vendors - CRUD"
    implemented: true
    working: false
    file: "server.py"
    stuck_count: 1
    priority: "high"
    needs_retesting: false
    status_history:
        - working: "NA"
        - agent: "main"
        - comment: "GET/POST/PUT vendors, toggle active, update location, update address"
        - working: false
        - agent: "testing"
        - comment: "❌ CRITICAL BUG: PUT /api/vendors/update-address endpoint is UNREACHABLE due to route ordering issue. FastAPI matches PUT /api/vendors/{vendor_id} (line 431) before PUT /api/vendors/update-address (line 831), treating 'update-address' as vendor_id parameter. Returns 404 'Vendor not found or not authorized'. FIX: Move update-address route definition BEFORE the parameterized {vendor_id} route. Other vendor operations working: ✅ my-profile, ✅ toggle-active, ✅ update-location, ✅ GET vendor detail, ✅ GET all vendors."

  - task: "Menu Items - CRUD"
    implemented: true
    working: true
    file: "server.py"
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

  - task: "Reviews"
    implemented: true
    working: true
    file: "server.py"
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

  - task: "Favorites"
    implemented: true
    working: true
    file: "server.py"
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

  - task: "Search"
    implemented: true
    working: true
    file: "server.py"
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

  - task: "AI Feedback (Gemini)"
    implemented: true
    working: true
    file: "server.py"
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

  - task: "Stripe Promotion"
    implemented: true
    working: true
    file: "server.py"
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
  version: "2.0"
  test_sequence: 2
  run_ui: true

test_plan:
  current_focus:
    - "Auth flows (login with test credentials)"
    - "Customer home screen (map, vendor list, address, favorites, pull-to-refresh, fullscreen map)"
    - "Vendor dashboard (toggle active, AI feedback, promote, address edit)"
    - "Menu management (add/edit/delete items, image upload on native)"
    - "Search functionality"
    - "Vendor detail page (reviews, directions)"
    - "Profile switching between customer and vendor mode"
  stuck_tasks: []
  test_all: true
  test_priority: "high_first"

agent_communication:
    - agent: "main"
    - message: "Complete E2E testing needed on all features. Test credentials are in /app/memory/test_credentials.md (customer@demo.com / demo123, sharma.momos@demo.com / demo123). Backend runs on port 8001, frontend on port 3000. The AI feedback endpoint may fail with budget exceeded error - verify error handling works gracefully. Stripe promote uses test key sk_test_emergent. Image upload via expo-image-picker won't work on web preview but the UI should render correctly. Test both customer and vendor flows."
    - agent: "testing"
    - message: "✅ BACKEND TESTING COMPLETE: 24/25 tests passed. ❌ CRITICAL BUG FOUND: PUT /api/vendors/update-address endpoint unreachable due to FastAPI route ordering issue. The parameterized route PUT /api/vendors/{vendor_id} (line 431) matches before PUT /api/vendors/update-address (line 831), causing 404 errors. FIX REQUIRED: Move the update-address route definition to appear BEFORE the {vendor_id} parameterized route in server.py. All other backend APIs working correctly including auth, vendors, menu CRUD, reviews, favorites, search, AI feedback (with proper error handling), and Stripe promotion."

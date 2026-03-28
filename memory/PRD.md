# Cart Compass - Street Food Locator App

## Overview
Mobile-first street food vendor discovery app built with Expo React Native + FastAPI + MongoDB.

## Core Features

### Customer Features
- **Auth**: JWT email/password + Google Social Login (Emergent Auth)
- **Map View**: Interactive OpenStreetMap (Leaflet) showing nearby vendors with markers
- **Vendor List**: Scrollable card view with ratings, distance, and descriptions
- **Search**: Full-text search across vendors and menu items
- **Vendor Detail**: Menu items, reviews/ratings, favorite toggle
- **Reviews**: Star ratings + text comments on vendor pages
- **Favorites**: Save/unsave vendors, dedicated favorites tab

### Vendor Features
- **Dashboard**: Analytics (views, rating, reviews count)
- **Active/Inactive Toggle**: Control visibility on customer maps
- **Update Live Location**: GPS-based manual location update
- **Menu Management**: Full CRUD for menu items (name, price, veg/non-veg, category, description)
- **Vendor Profile**: Create vendor profile from customer account

## Tech Stack
- **Frontend**: Expo Router (React Native), AsyncStorage, expo-location, WebView
- **Backend**: FastAPI, Motor (async MongoDB), bcrypt, PyJWT, httpx
- **Database**: MongoDB with 2dsphere geospatial indexing
- **Map**: OpenStreetMap + Leaflet (via iframe on web / WebView on mobile)
- **Auth**: JWT tokens + Emergent Google OAuth
- **Real-time**: WebSocket support for vendor location/status updates

## API Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/register | Register new user |
| POST | /api/auth/login | Email/password login |
| POST | /api/auth/google-session | Google OAuth login |
| GET | /api/auth/me | Get current user |
| GET | /api/vendors/nearby | Nearby vendors (geo query) |
| GET | /api/vendors/all | All active vendors |
| GET | /api/vendors/{id} | Vendor detail + menu + reviews |
| POST | /api/vendors | Create vendor profile |
| PUT | /api/vendors/{id} | Update vendor profile |
| POST | /api/vendors/update-location | Update vendor GPS |
| POST | /api/vendors/toggle-active | Toggle active status |
| GET | /api/vendors/{id}/menu | Get vendor menu |
| POST | /api/vendors/{id}/menu | Add menu item |
| PUT | /api/menu/{id} | Update menu item |
| DELETE | /api/menu/{id} | Delete menu item |
| GET | /api/vendors/{id}/reviews | Get vendor reviews |
| POST | /api/vendors/{id}/reviews | Add/update review |
| GET | /api/search?q= | Search vendors + menu |
| GET | /api/favorites | Get user favorites |
| POST | /api/favorites/{id} | Toggle favorite |
| WS | /api/ws | WebSocket for real-time updates |

## Seed Data
6 demo vendors around Delhi with 18 menu items:
- Sharma Ji Momos, Vada Pav King, Raju Chaat Corner
- South Indian Express, Biryani Brothers, Fresh Juice Paradise

## Screen Architecture
1. **Auth Screen** - Login/Register with role selection + Google OAuth
2. **Home Tab** - Map + vendor cards (Customer) / Dashboard (Vendor)
3. **Explore Tab** - Search + browse (Customer) / Menu management (Vendor)
4. **Favorites Tab** - Saved vendors
5. **Profile Tab** - User info, vendor mode toggle, logout
6. **Vendor Detail** - Full vendor page with menu, reviews, favorite

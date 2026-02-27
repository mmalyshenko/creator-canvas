#!/usr/bin/env python3
"""
Creator Canvas API Backend Testing
Tests all the API endpoints for the drawing tutorial platform
"""

import requests
import json
import sys
import base64
from datetime import datetime

# Backend URL from environment
BACKEND_URL = "https://canvas-tutor-kids.preview.emergentagent.com/api"

class CreatorCanvasAPITester:
    def __init__(self):
        self.session = requests.Session()
        self.test_results = []
        
    def log_test(self, test_name, success, details):
        """Log test results"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}")
        if details:
            print(f"   Details: {details}")
        
        self.test_results.append({
            "test": test_name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        })
        
    def test_health_check(self):
        """Test the health check endpoint"""
        try:
            response = self.session.get(f"{BACKEND_URL}/health", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "status" in data and data["status"] == "healthy":
                    self.log_test("Health Check", True, f"Status: {data['status']}")
                    return True
                else:
                    self.log_test("Health Check", False, f"Invalid response format: {data}")
                    return False
            else:
                self.log_test("Health Check", False, f"Status code: {response.status_code}")
                return False
                
        except Exception as e:
            self.log_test("Health Check", False, f"Exception: {str(e)}")
            return False
    
    def test_get_tutorials_list(self):
        """Test getting tutorials list"""
        try:
            response = self.session.get(f"{BACKEND_URL}/tutorials", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    # Check if Monitor Lizard tutorial exists
                    monitor_lizard_tutorial = None
                    for tutorial in data:
                        if tutorial.get("title") == "How to Draw a Monitor Lizard":
                            monitor_lizard_tutorial = tutorial
                            break
                    
                    if monitor_lizard_tutorial:
                        self.log_test("Get Tutorials List", True, 
                                    f"Found {len(data)} tutorials, including Monitor Lizard tutorial")
                        return data, monitor_lizard_tutorial
                    else:
                        self.log_test("Get Tutorials List", False, 
                                    f"Found {len(data)} tutorials but no Monitor Lizard tutorial")
                        return data, None
                else:
                    self.log_test("Get Tutorials List", False, f"Response is not a list: {type(data)}")
                    return None, None
            else:
                self.log_test("Get Tutorials List", False, f"Status code: {response.status_code}")
                return None, None
                
        except Exception as e:
            self.log_test("Get Tutorials List", False, f"Exception: {str(e)}")
            return None, None
    
    def test_get_specific_tutorial(self, tutorial_id):
        """Test getting a specific tutorial by ID"""
        try:
            response = self.session.get(f"{BACKEND_URL}/tutorials/{tutorial_id}", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate required fields
                required_fields = ["tutorial_id", "title", "is_free", "steps"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Get Specific Tutorial", False, 
                                f"Missing fields: {missing_fields}")
                    return None
                
                # Check if it's the Monitor Lizard tutorial
                if data.get("title") == "How to Draw a Monitor Lizard":
                    # Validate specific requirements
                    checks = []
                    
                    # Check is_free
                    if data.get("is_free") == True:
                        checks.append("✓ is_free: true")
                    else:
                        checks.append("✗ is_free should be true")
                    
                    # Check steps array
                    steps = data.get("steps", [])
                    if len(steps) >= 1:
                        checks.append(f"✓ steps: {len(steps)} step(s)")
                    else:
                        checks.append("✗ steps array should have at least 1 step")
                    
                    # Check thumbnail_b64
                    thumbnail = data.get("thumbnail_b64")
                    if thumbnail and len(thumbnail) > 100:  # Basic check for base64 string
                        checks.append("✓ thumbnail_b64: valid base64 string")
                    else:
                        checks.append("✗ thumbnail_b64 missing or invalid")
                    
                    all_passed = all("✓" in check for check in checks)
                    self.log_test("Get Specific Tutorial", all_passed, "; ".join(checks))
                    return data
                else:
                    self.log_test("Get Specific Tutorial", True, 
                                f"Retrieved tutorial: {data.get('title')}")
                    return data
                    
            elif response.status_code == 404:
                self.log_test("Get Specific Tutorial", False, "Tutorial not found (404)")
                return None
            else:
                self.log_test("Get Specific Tutorial", False, f"Status code: {response.status_code}")
                return None
                
        except Exception as e:
            self.log_test("Get Specific Tutorial", False, f"Exception: {str(e)}")
            return None
    
    def test_seed_tutorial(self):
        """Test seeding the lizard tutorial"""
        try:
            response = self.session.post(f"{BACKEND_URL}/seed-lizard-tutorial", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                message = data.get("message", "")
                tutorial_id = data.get("tutorial_id")
                
                if "already exists" in message.lower():
                    self.log_test("Seed Tutorial", True, 
                                f"Tutorial already exists (ID: {tutorial_id})")
                    return tutorial_id
                elif "seeded" in message.lower():
                    self.log_test("Seed Tutorial", True, 
                                f"Tutorial created successfully (ID: {tutorial_id})")
                    return tutorial_id
                else:
                    self.log_test("Seed Tutorial", False, f"Unexpected message: {message}")
                    return tutorial_id
                    
            elif response.status_code == 500:
                error_detail = response.json().get("detail", "Internal server error")
                if "image not found" in error_detail.lower():
                    self.log_test("Seed Tutorial", False, 
                                "Base64 lizard image file not found at /tmp/monitor_lizard_b64.txt")
                else:
                    self.log_test("Seed Tutorial", False, f"Server error: {error_detail}")
                return None
            else:
                self.log_test("Seed Tutorial", False, f"Status code: {response.status_code}")
                return None
                
        except Exception as e:
            self.log_test("Seed Tutorial", False, f"Exception: {str(e)}")
            return None
    
    def create_sample_base64_image(self):
        """Create a sample base64 image for testing"""
        try:
            # Create a simple base64 encoded image (1x1 transparent PNG)
            simple_png_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg=="
            
            # Write to the expected location
            with open('/tmp/monitor_lizard_b64.txt', 'w') as f:
                f.write(simple_png_b64)
                
            self.log_test("Create Sample Image", True, "Created sample base64 image file")
            return True
            
        except Exception as e:
            self.log_test("Create Sample Image", False, f"Exception: {str(e)}")
            return False
    
    def run_comprehensive_test(self):
        """Run all API tests in sequence"""
        print(f"🚀 Starting Creator Canvas API Tests")
        print(f"Backend URL: {BACKEND_URL}")
        print("=" * 60)
        
        # Test 1: Health Check
        health_ok = self.test_health_check()
        
        if not health_ok:
            print("\n❌ Backend is not healthy. Stopping tests.")
            return False
        
        # Test 2: Create sample image for seeding (if needed)
        self.create_sample_base64_image()
        
        # Test 3: Seed Tutorial
        tutorial_id = self.test_seed_tutorial()
        
        # Test 4: Get Tutorials List
        tutorials_list, monitor_tutorial = self.test_get_tutorials_list()
        
        # Use tutorial ID from either seed response or list
        if not tutorial_id and monitor_tutorial:
            tutorial_id = monitor_tutorial.get("tutorial_id")
        
        # Test 5: Get Specific Tutorial
        if tutorial_id:
            tutorial_details = self.test_get_specific_tutorial(tutorial_id)
        else:
            self.log_test("Get Specific Tutorial", False, "No tutorial ID available for testing")
        
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results if result["success"])
        total = len(self.test_results)
        
        print(f"Tests passed: {passed}/{total}")
        
        if passed == total:
            print("🎉 ALL TESTS PASSED!")
            return True
        else:
            print("⚠️  SOME TESTS FAILED")
            print("\nFailed tests:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  - {result['test']}: {result['details']}")
            return False

if __name__ == "__main__":
    tester = CreatorCanvasAPITester()
    success = tester.run_comprehensive_test()
    
    # Exit with appropriate code
    sys.exit(0 if success else 1)
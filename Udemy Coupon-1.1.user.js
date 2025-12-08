// ==UserScript==
// @name         Udemy Coupon
// @namespace    http://tampermonkey.net/
// @version      1.1
// @description  Extract coupon, auto-fill, apply, and enroll on Udemy
// @author       You
// @match        https://couponscorpion.com/*
// @match        https://www.udemy.com/course/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// ==/UserScript==

(function() {
    'use strict';

    // Store for coupon data
    const COUPON_STORAGE_KEY = 'udemyCouponData';

    // Track automation state
    const AUTOMATION_STATE = {
        waitingForRedirect: false,
        shouldAutoProcess: false
    };

    // Function to extract coupon from CouponsCorpion
    function extractCouponFromCouponsCorpion() {
        console.log('Looking for coupon on CouponsCorpion...');

        // Find the div you mentioned
        const targetDiv = document.querySelector('div.disablemobileborder.single_top_postproduct.pt20.pb20.border-top.border-grey-bottom.mb30.flowhidden.clearfix');

        if (!targetDiv) {
            console.log('Target div not found');
            showNotification('Error: Could not find coupon section', 'error');
            return;
        }

        console.log('Found target div:', targetDiv);

        // Find the button wrapper with coupon link
        const buttonWrapper = targetDiv.querySelector('span.rh_button_wrapper');
        if (!buttonWrapper) {
            console.log('Button wrapper not found');
            showNotification('Error: Could not find coupon button', 'error');
            return;
        }

        // Find the link inside button wrapper
        const couponLink = buttonWrapper.querySelector('a');
        if (!couponLink || !couponLink.href) {
            console.log('Coupon link not found');
            showNotification('Error: Could not find coupon link', 'error');
            return;
        }

        console.log('Found coupon link:', couponLink.href);

        // Extract the coupon code from the URL
        let couponCode = '';
        let udemyUrl = '';

        // Try to extract from the redirect URL first
        if (couponLink.href.includes('out.php')) {
            // This is a redirect link, try to extract final Udemy URL
            const urlParams = new URLSearchParams(couponLink.href.split('?')[1] || '');
            const goParam = urlParams.get('go');

            if (goParam) {
                try {
                    const decodedGo = atob(goParam);
                    console.log('Decoded go parameter:', decodedGo);

                    // Extract Udemy URL
                    const udemyMatch = decodedGo.match(/https?:\/\/www\.udemy\.com\/course\/[^\s]+/);
                    if (udemyMatch) {
                        udemyUrl = udemyMatch[0];
                        console.log('Found Udemy URL:', udemyUrl);

                        // Extract coupon code from Udemy URL
                        const couponMatch = udemyUrl.match(/couponCode=([^&]+)/);
                        if (couponMatch) {
                            couponCode = decodeURIComponent(couponMatch[1]);
                            console.log('Extracted coupon from Udemy URL:', couponCode);
                        }
                    }
                } catch (e) {
                    console.error('Error decoding:', e);
                }
            }
        } else {
            // Direct Udemy link
            udemyUrl = couponLink.href;
            const couponMatch = udemyUrl.match(/couponCode=([^&]+)/);
            if (couponMatch) {
                couponCode = decodeURIComponent(couponMatch[1]);
            }
        }

        // If no coupon found, try from button text
        if (!couponCode) {
            const buttonText = couponLink.textContent || couponLink.innerText || '';
            const textMatch = buttonText.match(/[A-Z0-9]{5,20}/);
            if (textMatch) {
                couponCode = textMatch[0];
                console.log('Found coupon in button text:', couponCode);
            }
        }

        if (!couponCode) {
            couponCode = 'EXTRACT_FAILED';
            showNotification('⚠️ Could not extract coupon code', 'warning');
        }

        // Save coupon data and set automation flag
        const couponData = {
            couponCode: couponCode,
            sourceUrl: window.location.href,
            extractedAt: new Date().toISOString(),
            udemyUrl: udemyUrl || couponLink.href,
            shouldAutoProcess: true  // Flag to trigger auto-processing
        };

        GM_setValue(COUPON_STORAGE_KEY, couponData);
        console.log('Coupon data saved:', couponData);

        // Set automation state
        AUTOMATION_STATE.waitingForRedirect = true;
        AUTOMATION_STATE.shouldAutoProcess = true;

        // Show notification with countdown
        showNotificationWithCountdown(`✅ Coupon extracted: ${couponCode}`, 'success', 'Going to Udemy in', 3, () => {
            // Navigate to Udemy
            if (udemyUrl) {
                window.location.href = udemyUrl;
            } else {
                window.location.href = couponLink.href;
            }
        });
    }

    // Function to fully automate Udemy process
    function automateUdemyProcess() {
        console.log('Starting Udemy automation process...');

        const couponData = GM_getValue(COUPON_STORAGE_KEY, null);

        if (!couponData || !couponData.shouldAutoProcess) {
            console.log('No automation requested');
            return;
        }

        console.log('Automating with coupon:', couponData.couponCode);

        // Step 1: Scroll to coupon input
        scrollToCouponInput(() => {
            // Step 2: Fill coupon input
            fillCouponInput(couponData.couponCode, () => {
                // Step 3: Wait and click Apply
                waitAndClickApply(() => {
                    // Step 4: Wait and click Enroll Now
                    waitAndClickEnrollNow();
                });
            });
        });
    }

    // Step 1: Scroll to coupon input
    function scrollToCouponInput(callback) {
        console.log('Step 1: Scrolling to coupon input...');

        // First, try to find the coupon input
        const couponSelectors = [
            'input[data-purpose="coupon-input"]',
            'input[placeholder*="coupon" i]',
            'input[placeholder*="Coupon" i]',
            'input[aria-label*="coupon" i]',
            'input[aria-label*="Coupon" i]',
            '#u13-form-group--53',
            'input.ud-text-input[type="text"]'
        ];

        let couponInput = null;
        for (const selector of couponSelectors) {
            const element = document.querySelector(selector);
            if (element) {
                couponInput = element;
                break;
            }
        }

        if (!couponInput) {
            // Search all inputs
            const allInputs = document.querySelectorAll('input[type="text"]');
            allInputs.forEach(input => {
                const placeholder = input.placeholder || '';
                const ariaLabel = input.getAttribute('aria-label') || '';
                if (placeholder.toLowerCase().includes('coupon') ||
                    ariaLabel.toLowerCase().includes('coupon')) {
                    couponInput = input;
                }
            });
        }

        if (couponInput) {
            // Scroll to the input with smooth behavior
            couponInput.scrollIntoView({
                behavior: 'smooth',
                block: 'center'
            });

            // Highlight the input for visual feedback
            highlightElement(couponInput);

            showNotification('📜 Scrolled to coupon input', 'info');

            // Wait a bit after scrolling, then callback
            setTimeout(callback, 1000);
        } else {
            console.log('Coupon input not found, cannot scroll');
            callback(); // Continue anyway
        }
    }

    // Step 2: Fill coupon input
    function fillCouponInput(couponCode, callback) {
        console.log('Step 2: Filling coupon input...');

        // Find coupon input again
        const couponInput = findCouponInput();

        if (!couponInput) {
            console.log('Coupon input not found for filling');
            callback();
            return;
        }

        // Check if already filled
        if (couponInput.value && couponInput.value.trim() !== '') {
            console.log('Coupon input already has value:', couponInput.value);
            showNotification(`ℹ️ Already has: ${couponInput.value}`, 'info');
            callback();
            return;
        }

        // Simulate typing (character by character for realism)
        simulateTyping(couponInput, couponCode, () => {
            console.log('✅ Coupon filled:', couponCode);
            showNotification(`✅ Coupon filled: ${couponCode}`, 'success');

            // Wait 1.5 seconds before next step
            setTimeout(callback, 1500);
        });
    }

    // Step 3: Wait and click Apply
    function waitAndClickApply(callback) {
        console.log('Step 3: Looking for Apply button...');

        showNotification('🔍 Looking for Apply button...', 'info');

        // Wait a bit for any animations
        setTimeout(() => {
            const applyButton = findApplyButton();

            if (applyButton) {
                console.log('Found Apply button, clicking...');

                // Highlight button before clicking
                highlightElement(applyButton);

                // Click the button
                applyButton.click();

                showNotification('✅ Apply button clicked', 'success');

                // Wait 2 seconds for coupon validation, then callback
                setTimeout(callback, 2000);
            } else {
                console.log('Apply button not found');
                showNotification('⚠️ Apply button not found', 'warning');
                callback(); // Continue anyway
            }
        }, 1000);
    }

    // Step 4: Wait and click Enroll Now
    function waitAndClickEnrollNow() {
        console.log('Step 4: Looking for Enroll Now button...');

        showNotification('🔍 Looking for Enroll Now button...', 'info');

        // Wait 3 seconds for page to update after coupon application
        setTimeout(() => {
            const enrollButton = findEnrollNowButton();

            if (enrollButton) {
                console.log('Found Enroll Now button, clicking...');

                // Scroll to enroll button
                enrollButton.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center'
                });

                // Highlight button
                highlightElement(enrollButton);

                // Wait a bit, then click
                setTimeout(() => {
                    enrollButton.click();
                    showNotification('✅ Enroll Now button clicked!', 'success');

                    // Clear automation flag
                    const couponData = GM_getValue(COUPON_STORAGE_KEY, null);
                    if (couponData) {
                        couponData.shouldAutoProcess = false;
                        GM_setValue(COUPON_STORAGE_KEY, couponData);
                    }

                    // Show final success message
                    setTimeout(() => {
                        showNotification('🎉 Course enrollment started! Check your cart.', 'success');
                    }, 1000);

                }, 1500);

            } else {
                console.log('Enroll Now button not found');
                showNotification('⚠️ Enroll Now button not found', 'warning');

                // Try to find Add to Cart as fallback
                setTimeout(() => {
                    const addToCartButton = findAddToCartButton();
                    if (addToCartButton) {
                        console.log('Found Add to Cart button instead');
                        addToCartButton.click();
                        showNotification('✅ Added to cart!', 'success');
                    }
                }, 1000);
            }
        }, 3000);
    }

    // Helper function to find coupon input
    function findCouponInput() {
        const selectors = [
            'input[data-purpose="coupon-input"]',
            'input[placeholder*="coupon" i]',
            '#u13-form-group--53',
            'input.ud-text-input[type="text"]'
        ];

        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element) return element;
        }

        return null;
    }

    // Helper function to find Apply button
    function findApplyButton() {
        // Try multiple ways to find Apply button
        const applySelectors = [
            'button[data-purpose*="coupon" i]',
            'button:contains("Apply")',
            'button:contains("apply")',
            'button[aria-label*="Apply" i]',
            '.ud-btn:contains("Apply")'
        ];

        // Check all buttons
        const allButtons = document.querySelectorAll('button');
        for (const button of allButtons) {
            const text = (button.textContent || button.innerText || '').toLowerCase().trim();
            if (text === 'apply' || text.includes('apply coupon')) {
                return button;
            }
        }

        return null;
    }

    // Helper function to find Enroll Now button
    function findEnrollNowButton() {
        const enrollSelectors = [
            'button:contains("Enroll Now")',
            'button:contains("Buy Now")',
            'button[data-purpose*="buy-this-course-button"]',
            '.ud-btn:contains("Enroll Now")',
            '.purchase-section button'
        ];

        // Check all buttons
        const allButtons = document.querySelectorAll('button');
        for (const button of allButtons) {
            const text = (button.textContent || button.innerText || '').toLowerCase().trim();
            if (text.includes('enroll now') || text.includes('buy now')) {
                return button;
            }
        }

        return null;
    }

    // Helper function to find Add to Cart button
    function findAddToCartButton() {
        const allButtons = document.querySelectorAll('button');
        for (const button of allButtons) {
            const text = (button.textContent || button.innerText || '').toLowerCase().trim();
            if (text.includes('add to cart') || text.includes('add to basket')) {
                return button;
            }
        }
        return null;
    }

    // Helper function to simulate typing
    function simulateTyping(inputElement, text, callback) {
        let index = 0;

        function typeCharacter() {
            if (index < text.length) {
                inputElement.value = text.substring(0, index + 1);

                // Trigger input event
                inputElement.dispatchEvent(new Event('input', { bubbles: true }));
                inputElement.dispatchEvent(new Event('change', { bubbles: true }));

                index++;

                // Random delay between characters (30-80ms)
                setTimeout(typeCharacter, 30 + Math.random() * 50);
            } else {
                // Trigger final events
                inputElement.dispatchEvent(new Event('blur', { bubbles: true }));
                callback();
            }
        }

        typeCharacter();
    }

    // Helper function to highlight element
    function highlightElement(element) {
        const originalBorder = element.style.border;
        const originalBoxShadow = element.style.boxShadow;

        // Add highlight effect
        element.style.border = '2px solid #4CAF50';
        element.style.boxShadow = '0 0 10px rgba(76, 175, 80, 0.5)';

        // Remove highlight after 1.5 seconds
        setTimeout(() => {
            element.style.border = originalBorder;
            element.style.boxShadow = originalBoxShadow;
        }, 1500);
    }

    // Function to add extract button to CouponsCorpion
    function addExtractButton() {
        console.log('Adding extract button to CouponsCorpion...');

        // Find the target div
        let targetDiv = document.querySelector('div.disablemobileborder.single_top_postproduct.pt20.pb20.border-top.border-grey-bottom.mb30.flowhidden.clearfix');

        if (!targetDiv) {
            // Try alternative selectors
            const alternativeSelectors = [
                'article.post',
                'div.post-content',
                'div.entry-content',
                'div.single-post',
                'main article'
            ];

            for (const selector of alternativeSelectors) {
                const element = document.querySelector(selector);
                if (element) {
                    targetDiv = element;
                    break;
                }
            }

            if (!targetDiv) {
                console.log('No suitable div found for button placement');
                return;
            }
        }

        // Check if button already exists
        if (document.getElementById('tm-coupon-extract-btn')) {
            return;
        }

        // Create extract button
        const extractBtn = document.createElement('button');
        extractBtn.id = 'tm-coupon-extract-btn';
        extractBtn.innerHTML = '🎫 Extract & Auto-Enroll on Udemy';
        extractBtn.style.cssText = `
            background: linear-gradient(to right, #FF416C, #FF4B2B);
            color: white;
            border: none;
            padding: 15px 25px;
            border-radius: 10px;
            cursor: pointer;
            font-family: Arial, sans-serif;
            font-size: 18px;
            font-weight: bold;
            margin: 25px 0;
            display: block;
            width: 100%;
            max-width: 350px;
            text-align: center;
            box-shadow: 0 6px 20px rgba(255, 75, 43, 0.3);
            transition: all 0.3s;
        `;

        extractBtn.onmouseover = () => {
            extractBtn.style.transform = 'translateY(-3px) scale(1.02)';
            extractBtn.style.boxShadow = '0 10px 25px rgba(255, 75, 43, 0.4)';
        };

        extractBtn.onmouseout = () => {
            extractBtn.style.transform = 'translateY(0) scale(1)';
            extractBtn.style.boxShadow = '0 6px 20px rgba(255, 75, 43, 0.3)';
        };

        extractBtn.onclick = extractCouponFromCouponsCorpion;

        // Add description below button
        const description = document.createElement('div');
        description.innerHTML = `
            <div style="margin-top: 10px; font-size: 14px; color: #666; max-width: 350px;">
                <strong>Auto-process includes:</strong><br>
                1. Extract coupon code<br>
                2. Go to Udemy<br>
                3. Scroll to coupon input<br>
                4. Auto-fill coupon<br>
                5. Click Apply<br>
                6. Click Enroll Now
            </div>
        `;

        // Insert button and description
        const existingButtonWrapper = targetDiv.querySelector('span.rh_button_wrapper');
        if (existingButtonWrapper) {
            existingButtonWrapper.parentNode.insertBefore(extractBtn, existingButtonWrapper.nextSibling);
            existingButtonWrapper.parentNode.insertBefore(description, extractBtn.nextSibling);
        } else {
            targetDiv.appendChild(extractBtn);
            targetDiv.appendChild(description);
        }

        console.log('Extract button added successfully');
    }

    // Helper function to show notification
    function showNotification(message, type = 'info') {
        const existing = document.getElementById('tm-notification');
        if (existing) existing.remove();

        const notification = document.createElement('div');
        notification.id = 'tm-notification';
        notification.innerHTML = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 20px;
            background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : type === 'warning' ? '#ff9800' : '#2196F3'};
            color: white;
            border-radius: 8px;
            z-index: 999999;
            font-family: Arial, sans-serif;
            font-size: 14px;
            box-shadow: 0 4px 15px rgba(0,0,0,0.2);
            max-width: 400px;
        `;

        document.body.appendChild(notification);
        setTimeout(() => notification.remove(), 5000);
    }

    // Helper function to show notification with countdown
    function showNotificationWithCountdown(message, type, countdownText, seconds, action) {
        const existing = document.getElementById('tm-notification');
        if (existing) existing.remove();

        let remaining = seconds;

        const notification = document.createElement('div');
        notification.id = 'tm-notification';
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 20px;
            background: ${type === 'success' ? '#4CAF50' : type === 'error' ? '#f44336' : '#2196F3'};
            color: white;
            border-radius: 8px;
            z-index: 999999;
            font-family: Arial, sans-serif;
            font-size: 14px;
            box-shadow: 0 4px 15px rgba(0,0,0,0.2);
            max-width: 400px;
        `;

        function updateContent() {
            notification.innerHTML = `
                <div style="margin-bottom: 15px; font-size: 16px;">${message}</div>
                <div style="margin-bottom: 10px;">${countdownText} <strong style="font-size: 18px;">${remaining}</strong> seconds</div>
                <div style="display: flex; gap: 10px;">
                    <button id="tm-go-now" style="
                        background: rgba(255,255,255,0.2);
                        color: white;
                        border: 1px solid rgba(255,255,255,0.5);
                        padding: 8px 15px;
                        border-radius: 4px;
                        cursor: pointer;
                        font-size: 13px;
                        flex: 1;
                    ">Go Now</button>
                    <button id="tm-cancel" style="
                        background: transparent;
                        color: white;
                        border: 1px solid rgba(255,255,255,0.5);
                        padding: 8px 15px;
                        border-radius: 4px;
                        cursor: pointer;
                        font-size: 13px;
                        flex: 1;
                    ">Cancel</button>
                </div>
            `;

            // Add event listeners
            document.getElementById('tm-go-now').onclick = () => {
                clearInterval(countdownInterval);
                action();
                notification.remove();
            };

            document.getElementById('tm-cancel').onclick = () => {
                clearInterval(countdownInterval);
                notification.remove();

                // Clear automation flags
                AUTOMATION_STATE.waitingForRedirect = false;
                AUTOMATION_STATE.shouldAutoProcess = false;

                const couponData = GM_getValue(COUPON_STORAGE_KEY, null);
                if (couponData) {
                    couponData.shouldAutoProcess = false;
                    GM_setValue(COUPON_STORAGE_KEY, couponData);
                }
            };
        }

        document.body.appendChild(notification);
        updateContent();

        const countdownInterval = setInterval(() => {
            remaining--;
            updateContent();

            if (remaining <= 0) {
                clearInterval(countdownInterval);
                action();
                notification.remove();
            }
        }, 1000);
    }

    // Initialize based on current site
    if (window.location.hostname.includes('couponscorpion')) {
        // Run on CouponsCorpion
        window.addEventListener('load', () => {
            setTimeout(() => {
                addExtractButton();

                // Check if we have stored coupon data
                const couponData = GM_getValue(COUPON_STORAGE_KEY, null);
                if (couponData && couponData.shouldAutoProcess) {
                    console.log('Found pending automation:', couponData);
                    showNotification('🔄 Pending auto-enrollment detected', 'info');
                }
            }, 2000);
        });
    } else if (window.location.hostname.includes('udemy.com')) {
        // Run on Udemy
        window.addEventListener('load', () => {
            // Check if we should auto-process
            const couponData = GM_getValue(COUPON_STORAGE_KEY, null);

            if (couponData && couponData.shouldAutoProcess) {
                console.log('Starting auto-process on Udemy:', couponData);

                // Wait for page to fully load, then start automation
                setTimeout(() => {
                    showNotification('🚀 Starting auto-enrollment process...', 'info');
                    automateUdemyProcess();
                }, 3000);
            }
        });
    }

    // Add styles
    GM_addStyle(`
        #tm-coupon-extract-btn:hover {
            transform: translateY(-3px) scale(1.02) !important;
            box-shadow: 0 10px 25px rgba(255, 75, 43, 0.4) !important;
        }
        #tm-coupon-extract-btn:active {
            transform: translateY(-1px) !important;
        }
        #tm-notification button:hover {
            background: rgba(255,255,255,0.3) !important;
        }
        .tm-highlight {
            animation: pulse-highlight 1.5s ease-in-out;
        }
        @keyframes pulse-highlight {
            0% { box-shadow: 0 0 0 0 rgba(76, 175, 80, 0.7); }
            70% { box-shadow: 0 0 0 10px rgba(76, 175, 80, 0); }
            100% { box-shadow: 0 0 0 0 rgba(76, 175, 80, 0); }
        }
    `);

})();
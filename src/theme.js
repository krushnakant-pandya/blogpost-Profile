/*
* Kerge for Blogger - theme script
* Based on: Kerge - Resume / CV / vCard Template v2.5 by lmpixels (pages-switcher.js + main.js)
* Adapted for Blogger:
*  - hash-based subpage switching runs on the homepage only (where .subpages exists)
*  - unknown hashes (#comments, #more, ...) fall back to the first subpage instead of throwing
*  - the portfolio detail panel renders from the Blogger feed (window.KergePortfolio) instead of AJAX .html files
*  - PHP contact form + validator removed (Blogger ContactForm widget is used)
*  - menu links, mobile header, map address, share links and copyright year are filled in from the page
*/

var KergeConfig = window.KergeConfig || {};
// Values provided by the template: <body data-home="..."> and <link rel="canonical">
KergeConfig.homeUrl = KergeConfig.homeUrl || (document.body && document.body.getAttribute('data-home')) || '/';
(function () {
    var canonical = document.querySelector('link[rel="canonical"]');
    if (canonical && !KergeConfig.postUrl) {
        KergeConfig.postUrl = canonical.getAttribute('href');
    }
})();

/* ---------------------------------------------------------------------------
   Page transitions (from pages-switcher.js)
--------------------------------------------------------------------------- */
var PageTransitions = (function ($) {
"use strict";
    var sectionsContainer = $(".subpages"),
        isAnimating = false,
        endCurrentPage = true,
        endNextPage = false,
        menu = 'ul.site-main-menu',
        animEndEventNames = {
            'WebkitAnimation'   : 'webkitAnimationEnd',
            'OAnimation'        : 'oAnimationEnd',
            'msAnimation'       : 'MSAnimationEnd',
            'animation'         : 'animationend'
        },
        animEndEventName = animEndEventNames[Modernizr.prefixed('animation')],
        support = Modernizr.cssanimations,

        // [inClass, outClass] for animation numbers 1..67 (same order as the original switch)
        animations = [
            ['pt-page-moveFromRight', 'pt-page-moveToLeft'],
            ['pt-page-moveFromLeft', 'pt-page-moveToRight'],
            ['pt-page-moveFromBottom', 'pt-page-moveToTop'],
            ['pt-page-moveFromTop', 'pt-page-moveToBottom'],
            ['pt-page-moveFromRight pt-page-ontop', 'pt-page-fade'],
            ['pt-page-moveFromLeft pt-page-ontop', 'pt-page-fade'],
            ['pt-page-moveFromBottom pt-page-ontop', 'pt-page-fade'],
            ['pt-page-moveFromTop pt-page-ontop', 'pt-page-fade'],
            ['pt-page-moveFromRightFade', 'pt-page-moveToLeftFade'],
            ['pt-page-moveFromLeftFade', 'pt-page-moveToRightFade'],
            ['pt-page-moveFromBottomFade', 'pt-page-moveToTopFade'],
            ['pt-page-moveFromTopFade', 'pt-page-moveToBottomFade'],
            ['pt-page-moveFromRight', 'pt-page-moveToLeftEasing pt-page-ontop'],
            ['pt-page-moveFromLeft', 'pt-page-moveToRightEasing pt-page-ontop'],
            ['pt-page-moveFromBottom', 'pt-page-moveToTopEasing pt-page-ontop'],
            ['pt-page-moveFromTop', 'pt-page-moveToBottomEasing pt-page-ontop'],
            ['pt-page-moveFromRight pt-page-ontop', 'pt-page-scaleDown'],
            ['pt-page-moveFromLeft pt-page-ontop', 'pt-page-scaleDown'],
            ['pt-page-moveFromBottom pt-page-ontop', 'pt-page-scaleDown'],
            ['pt-page-moveFromTop pt-page-ontop', 'pt-page-scaleDown'],
            ['pt-page-scaleUpDown pt-page-delay300', 'pt-page-scaleDown'],
            ['pt-page-scaleUp pt-page-delay300', 'pt-page-scaleDownUp'],
            ['pt-page-scaleUp', 'pt-page-moveToLeft pt-page-ontop'],
            ['pt-page-scaleUp', 'pt-page-moveToRight pt-page-ontop'],
            ['pt-page-scaleUp', 'pt-page-moveToTop pt-page-ontop'],
            ['pt-page-scaleUp', 'pt-page-moveToBottom pt-page-ontop'],
            ['pt-page-scaleUpCenter pt-page-delay400', 'pt-page-scaleDownCenter'],
            ['pt-page-moveFromRight pt-page-delay200 pt-page-ontop', 'pt-page-rotateRightSideFirst'],
            ['pt-page-moveFromLeft pt-page-delay200 pt-page-ontop', 'pt-page-rotateLeftSideFirst'],
            ['pt-page-moveFromTop pt-page-delay200 pt-page-ontop', 'pt-page-rotateTopSideFirst'],
            ['pt-page-moveFromBottom pt-page-delay200 pt-page-ontop', 'pt-page-rotateBottomSideFirst'],
            ['pt-page-flipInLeft pt-page-delay500', 'pt-page-flipOutRight'],
            ['pt-page-flipInRight pt-page-delay500', 'pt-page-flipOutLeft'],
            ['pt-page-flipInBottom pt-page-delay500', 'pt-page-flipOutTop'],
            ['pt-page-flipInTop pt-page-delay500', 'pt-page-flipOutBottom'],
            ['pt-page-scaleUp', 'pt-page-rotateFall pt-page-ontop'],
            ['pt-page-rotateInNewspaper pt-page-delay500', 'pt-page-rotateOutNewspaper'],
            ['pt-page-moveFromRight', 'pt-page-rotatePushLeft'],
            ['pt-page-moveFromLeft', 'pt-page-rotatePushRight'],
            ['pt-page-moveFromBottom', 'pt-page-rotatePushTop'],
            ['pt-page-moveFromTop', 'pt-page-rotatePushBottom'],
            ['pt-page-rotatePullRight pt-page-delay180', 'pt-page-rotatePushLeft'],
            ['pt-page-rotatePullLeft pt-page-delay180', 'pt-page-rotatePushRight'],
            ['pt-page-rotatePullBottom pt-page-delay180', 'pt-page-rotatePushTop'],
            ['pt-page-rotatePullTop pt-page-delay180', 'pt-page-rotatePushBottom'],
            ['pt-page-moveFromRightFade', 'pt-page-rotateFoldLeft'],
            ['pt-page-moveFromLeftFade', 'pt-page-rotateFoldRight'],
            ['pt-page-moveFromBottomFade', 'pt-page-rotateFoldTop'],
            ['pt-page-moveFromTopFade', 'pt-page-rotateFoldBottom'],
            ['pt-page-rotateUnfoldLeft', 'pt-page-moveToRightFade'],
            ['pt-page-rotateUnfoldRight', 'pt-page-moveToLeftFade'],
            ['pt-page-rotateUnfoldTop', 'pt-page-moveToBottomFade'],
            ['pt-page-rotateUnfoldBottom', 'pt-page-moveToTopFade'],
            ['pt-page-rotateRoomLeftIn', 'pt-page-rotateRoomLeftOut pt-page-ontop'],
            ['pt-page-rotateRoomRightIn', 'pt-page-rotateRoomRightOut pt-page-ontop'],
            ['pt-page-rotateRoomTopIn', 'pt-page-rotateRoomTopOut pt-page-ontop'],
            ['pt-page-rotateRoomBottomIn', 'pt-page-rotateRoomBottomOut pt-page-ontop'],
            ['pt-page-rotateCubeLeftIn', 'pt-page-rotateCubeLeftOut pt-page-ontop'],
            ['pt-page-rotateCubeRightIn', 'pt-page-rotateCubeRightOut pt-page-ontop'],
            ['pt-page-rotateCubeTopIn', 'pt-page-rotateCubeTopOut pt-page-ontop'],
            ['pt-page-rotateCubeBottomIn', 'pt-page-rotateCubeBottomOut pt-page-ontop'],
            ['pt-page-rotateCarouselLeftIn', 'pt-page-rotateCarouselLeftOut pt-page-ontop'],
            ['pt-page-rotateCarouselRightIn', 'pt-page-rotateCarouselRightOut pt-page-ontop'],
            ['pt-page-rotateCarouselTopIn', 'pt-page-rotateCarouselTopOut pt-page-ontop'],
            ['pt-page-rotateCarouselBottomIn', 'pt-page-rotateCarouselBottomOut pt-page-ontop'],
            ['pt-page-rotateSidesIn pt-page-delay200', 'pt-page-rotateSidesOut'],
            ['pt-page-rotateSlideIn', 'pt-page-rotateSlideOut']
        ];

    function sectionExists(id) {
        return id && $('section.pt-page[data-id="' + id + '"]').length > 0;
    }

    function hashSection() {
        return location.hash.replace(/^#/, '').split('/')[0];
    }

    function menuLinkFor(id) {
        return $(menu + ' a[href$="#' + id + '"]').first();
    }

    function init() {
        $('.pt-page').each(function () {
            var $page = $(this);
            $page.data('originalClassList', $page.attr('class'));
        });

        // Menu clicks
        $('.pt-trigger').on("click", function (e) {
            var id = ($(this).attr('href') || '').split('#')[1];
            if (!sectionExists(id)) {
                return; // not a subpage link (e.g. external) - let the browser follow it
            }
            e.preventDefault();
            if (isAnimating) {
                return false;
            }
            activeMenuItem($(this));
            Animate($(this));
            location.hash = id;
        });

        window.onhashchange = function () {
            var id = hashSection();
            if (!sectionExists(id) || isAnimating) {
                return false;
            }
            var menuLink = menuLinkFor(id);
            activeMenuItem(menuLink);
            Animate(menuLink, id);
            ajaxLoader();
        };

        // Start page
        var startId = hashSection();
        if (!sectionExists(startId)) {
            startId = $('section.pt-page').first().attr('data-id');
            if (history.replaceState) {
                history.replaceState(null, '', location.pathname + location.search + '#' + startId);
            } else {
                location.hash = startId;
            }
        }
        var startLink = menuLinkFor(startId);
        activeMenuItem(startLink);
        Animate(startLink, startId);

        $('body').append('<div id="page-ajax-loaded" class="page-ajax-loaded animated rotateInDownRight"></div>');
        bindAjaxEvents();
        ajaxLoader();

        $(".lmpixels-arrow-right").on('click', function () {
            var activeItem = $('.site-main-menu li.active');
            if (activeItem.is(':last-child')) {
                $('.site-main-menu li:first-child').children("a").click();
            } else {
                activeItem.next("li").children("a").click();
            }
        });

        $(".lmpixels-arrow-left").on('click', function () {
            var activeItem = $('.site-main-menu li.active');
            if (activeItem.is(':first-child')) {
                $('.site-main-menu li:last-child').children("a").click();
            } else {
                activeItem.prev("li").children("a").click();
            }
        });
    }

    function activeMenuItem(item) {
        if (!item || !item.length) {
            return false;
        }
        $('ul.site-main-menu li').removeClass('active');
        item.first().parent().addClass('active');
    }

    /* ---- Portfolio detail panel (replaces AJAX-loaded portfolio-N.html files) ---- */
    function showContent(html) {
        var $panel = $('#page-ajax-loaded');
        $panel.html(html).removeClass('rotateOutDownRight closed').show();
        $('body').addClass('ajax-page-visible');
        $panel.find('.portfolio-page-carousel').owlCarousel({
            smartSpeed: 1200,
            items: 1,
            loop: true,
            dots: true,
            nav: true,
            navText: false,
            margin: 10
        });
    }

    function hideContent() {
        var $panel = $('#page-ajax-loaded');
        if (!$('body').hasClass('ajax-page-visible')) {
            return;
        }
        $panel.addClass('rotateOutDownRight closed');
        $('body').removeClass('ajax-page-visible');
        setTimeout(function () {
            $('#page-ajax-loaded.closed').html('').hide();
        }, 500);
    }

    function ajaxLoader() {
        if (!$('#page-ajax-loaded').length) {
            return; // not initialised yet; init() calls this again
        }
        var slug = location.hash.split('/')[1];
        if (slug && window.KergePortfolio && KergePortfolio.has(slug)) {
            showContent(KergePortfolio.render(slug));
        } else if (!slug) {
            hideContent();
        }
    }

    function bindAjaxEvents() {
        $(document)
            .on("click", ".site-main-menu a, #ajax-page-close-button", function (e) {
                if (this.id === 'ajax-page-close-button') {
                    e.preventDefault();
                }
                if ($('body').hasClass('ajax-page-visible')) {
                    hideContent();
                    if (this.id === 'ajax-page-close-button') {
                        location.hash = hashSection();
                    }
                }
            })
            .on("click", ".ajax-page-load", function (e) {
                var slug = $(this).attr('data-slug');
                if (!slug) {
                    return;
                }
                e.preventDefault();
                location.hash = hashSection() + '/' + slug;
            });
    }

    function Animate($pageTrigger, gotoPage) {
        var configured = $pageTrigger && $pageTrigger.attr('data-animation') || KergeConfig.animation,
            selectedAnimNumber, list, pair;

        if (!gotoPage) {
            gotoPage = (($pageTrigger && $pageTrigger.attr('href')) || '').split('#')[1];
        }
        if (!sectionExists(gotoPage)) {
            return false;
        }

        if (configured) {
            list = configured.toString().split('-');
            selectedAnimNumber = parseInt(list[Math.floor(Math.random() * list.length)], 10);
        } else {
            selectedAnimNumber = Math.floor(Math.random() * 67) + 1;
        }
        if (!(selectedAnimNumber >= 1 && selectedAnimNumber <= 67)) {
            selectedAnimNumber = 1;
        }
        pair = animations[selectedAnimNumber - 1];

        var inClass = pair[0],
            outClass = pair[1],
            $pageWrapper = sectionsContainer,
            currentPageId = $pageWrapper.data('current'),
            $currentPage = $('section[data-id="' + currentPageId + '"]'),
            $nextPage;

        if (currentPageId === gotoPage) {
            isAnimating = false;
            return false;
        }

        isAnimating = true;
        $pageWrapper.data('current', gotoPage);
        $nextPage = $('section[data-id="' + gotoPage + '"]').addClass('pt-page-current');
        $nextPage.scrollTop(0);

        if (!support || !$currentPage.length) {
            // nothing to animate out (first load) or no CSS animation support
            if ($currentPage.length) {
                resetPage($nextPage, $currentPage);
            } else if (support) {
                $nextPage.addClass(inClass).one(animEndEventName, function () {
                    resetPage($nextPage, $currentPage);
                    isAnimating = false;
                });
                return;
            }
            isAnimating = false;
            return;
        }

        endCurrentPage = false;
        endNextPage = false;

        $currentPage.addClass(outClass).on(animEndEventName, function () {
            $currentPage.off(animEndEventName);
            endCurrentPage = true;
            if (endNextPage) {
                resetPage($nextPage, $currentPage);
                isAnimating = false;
            }
        });

        $nextPage.addClass(inClass).on(animEndEventName, function () {
            $nextPage.off(animEndEventName);
            endNextPage = true;
            if (endCurrentPage) {
                resetPage($nextPage, $currentPage);
                isAnimating = false;
            }
        });
    }

    function resetPage($nextPage, $currentPage) {
        if ($currentPage && $currentPage.length) {
            $currentPage.attr('class', $currentPage.data('originalClassList'));
        }
        $nextPage.attr('class', $nextPage.data('originalClassList') + ' pt-page-current');
    }

    return {
        init: init,
        refresh: ajaxLoader
    };

})(jQuery);


/* ---------------------------------------------------------------------------
   Main (from main.js)
--------------------------------------------------------------------------- */
(function ($) {
"use strict";

    // Portfolio filters (Shuffle 3). Called by portfolio-feed.js once the grid is rendered.
    function portfolio_init() {
        var portfolio_grid = $('.portfolio-grid'),
            portfolio_filter = $('.portfolio-filters');

        if (portfolio_grid.length) {
            portfolio_grid.shuffle({
                speed: 450,
                itemSelector: 'figure'
            });

            portfolio_filter.on("click", ".filter", function (e) {
                portfolio_grid.shuffle('update');
                e.preventDefault();
                $('.portfolio-filters .filter').parent().removeClass('active');
                $(this).parent().addClass('active');
                portfolio_grid.shuffle('shuffle', $(this).attr('data-group'));
            });
        }
    }

    // Blog masonry. Called by portfolio-feed.js (homepage) and on listing pages.
    function blog_masonry_init() {
        var $container = $(".blog-masonry");
        if ($container.length) {
            $container.imagesLoaded(function () {
                $container.masonry();
            });
        }
    }

    window.KergeLayout = {
        initPortfolio: portfolio_init,
        initBlog: blog_masonry_init
    };

    // Hide Mobile menu
    function mobileMenuHide() {
        var windowWidth = $(window).width(),
            siteHeader = $('#site_header');

        if (windowWidth < 992) {
            siteHeader.addClass('mobile-menu-hide');
            setTimeout(function () {
                siteHeader.addClass('animate');
            }, 500);
        } else {
            siteHeader.removeClass('animate');
        }
    }

    // Menu links from the LinkList widget: "#resume", "http://#resume" or a full URL with a hash.
    // On the homepage they become "#resume"; elsewhere they point to the homepage section.
    function normalizeMenuLinks() {
        var isHome = $('.subpages').length > 0,
            home = KergeConfig.homeUrl || '/';

        $('.site-main-menu a').each(function () {
            var href = $(this).attr('href') || '',
                hashPos = href.indexOf('#'),
                id;
            if (hashPos === -1) {
                $(this).removeClass('pt-trigger');
                return;
            }
            id = href.substr(hashPos + 1);
            var isSamePage = hashPos === 0 || /^https?:\/\/#/.test(href) ||
                href.substr(0, hashPos).replace(/\/$/, '') === home.replace(/\/$/, '');
            if (!isSamePage) {
                $(this).removeClass('pt-trigger');
                return;
            }
            $(this).attr('href', isHome ? '#' + id : home + '#' + id);
        });
    }

    // Share buttons: <a class="btn" data-share="facebook|twitter|linkedin|whatsapp|email">
    function initShareButtons() {
        var url = encodeURIComponent((KergeConfig.postUrl || location.href.split('#')[0])),
            title = encodeURIComponent(KergeConfig.postTitle || document.title),
            targets = {
                facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + url,
                twitter: 'https://twitter.com/intent/tweet?url=' + url + '&text=' + title,
                linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url=' + url,
                whatsapp: 'https://api.whatsapp.com/send?text=' + title + '%20' + url,
                email: 'mailto:?subject=' + title + '&body=' + url
            };

        $('[data-share]').each(function () {
            var target = targets[$(this).attr('data-share')];
            if (target) {
                $(this).attr('href', target);
            }
        }).on('click', function (e) {
            if ($(this).attr('data-share') === 'email') {
                return;
            }
            e.preventDefault();
            window.open(this.href, '', 'menubar=no,toolbar=no,resizable=yes,scrollbars=yes,height=500,width=600');
        });
    }

    // Single post: avoid showing the featured image twice (thumbnail + first image in body)
    function dedupeFeaturedImage() {
        var $thumb = $('.post-thumbnail img');
        if (!$thumb.length) {
            return;
        }
        var key = function (src) {
            var parts = (src || '').split('?')[0].split('/');
            return parts[parts.length - 1];
        };
        var thumbKey = key($thumb.attr('data-original') || $thumb.attr('src'));
        var $first = $('.entry-content img').first();
        if ($first.length && key($first.attr('src')) === thumbKey) {
            var $wrap = $first.closest('.separator, table.tr-caption-container');
            ($wrap.length ? $wrap : $first.closest('a').length ? $first.closest('a') : $first).hide();
        }
    }

    //On Window load & Resize
    $(window)
        .on('load', function () {
            $(".preloader").fadeOut(800, "linear");

            if ($('.subpages')[0]) {
                PageTransitions.init();
            }
        })
        .on('resize', function () {
            mobileMenuHide();
        });

    // On Document Ready
    $(function () {
        normalizeMenuLinks();

        // Mobile header mirrors the sidebar photo
        var photo = $('.my-photo img').attr('src');
        if (photo) {
            $('.mobile-header-image img').attr('src', photo).show();
        }

        // Copyright year
        $('.js-year').text(new Date().getFullYear());

        // Listing pages render masonry server-side
        if (!$('.subpages').length) {
            blog_masonry_init();
        }

        initShareButtons();
        dedupeFeaturedImage();

        // Dark / light switch (KergeTheme is defined inline at the top of <body>)
        $('.kerge-mode-toggle').on('click', function (e) {
            e.preventDefault();
            if (window.KergeTheme) {
                KergeTheme.toggle();
            }
        });

        // Mobile menu
        $('.menu-toggle').on("click", function () {
            $('#site_header').addClass('animate');
            $('#site_header').toggleClass('mobile-menu-hide');
        });

        // Mobile menu hide on main menu item click
        $('.site-main-menu').on("click", "a", function () {
            mobileMenuHide();
        });

        // Testimonials Slider
        $(".testimonials.owl-carousel").owlCarousel({
            nav: true,
            items: 3,
            loop: false,
            navText: false,
            margin: 25,
            responsive: {
                0: { items: 1 },
                480: { items: 1 },
                768: { items: 2 },
                1200: { items: 2 }
            }
        });

        $(".clients.owl-carousel").imagesLoaded().owlCarousel({
            nav: true,
            items: 2,
            loop: false,
            navText: false,
            margin: 10,
            autoHeight: false,
            responsive: {
                0: { items: 2 },
                768: { items: 4 },
                1200: { items: 6 }
            }
        });

        // Text rotation
        $('.text-rotation').owlCarousel({
            loop: true,
            dots: false,
            nav: false,
            margin: 0,
            items: 1,
            autoplay: true,
            autoplayHoverPause: false,
            autoplayTimeout: 3800,
            animateOut: 'fadeOut',
            animateIn: 'fadeIn'
        });

        // Lightbox init
        $('body').magnificPopup({
            delegate: 'a.lightbox',
            type: 'image',
            removalDelay: 300,
            mainClass: 'mfp-fade',
            image: {
                titleSrc: 'title',
                gallery: {
                    enabled: true
                }
            },
            iframe: {
                markup: '<div class="mfp-iframe-scaler">' +
                        '<div class="mfp-close"></div>' +
                        '<iframe class="mfp-iframe" frameborder="0" allowfullscreen></iframe>' +
                        '<div class="mfp-title mfp-bottom-iframe-title"></div>' +
                      '</div>',
                patterns: {
                    youtube: {
                        index: 'youtube.com/',
                        id: null,
                        src: '%id%?autoplay=1'
                    },
                    vimeo: {
                        index: 'vimeo.com/',
                        id: '/',
                        src: '//player.vimeo.com/video/%id%?autoplay=1'
                    },
                    gmaps: {
                        index: '//maps.google.',
                        src: '%id%&output=embed'
                    }
                },
                srcAction: 'iframe_src'
            },
            callbacks: {
                markupParse: function (template, values, item) {
                    values.title = item.el.attr('title');
                }
            }
        });

        // Form Controls (ContactForm widget inputs use .form-control)
        $('.form-control')
            .on("focusin", function () {
                $(this).parent('.form-group').addClass('form-group-focus');
            })
            .on("focusout", function () {
                if ($(this).val().length === 0) {
                    $(this).parent('.form-group').removeClass('form-group-focus');
                }
            });

        // Google Maps - address comes from data-address on .lmpixels-map (Contact Info widget)
        var $map = $(".lmpixels-map");
        if ($map.length && $map.attr('data-address')) {
            var address = encodeURIComponent($map.attr('data-address'));
            $map.find('iframe').attr('src', 'https://maps.google.com/maps?q=' + address + '&t=m&z=16&output=embed&iwloc=near');
        } else {
            $map.hide();
        }
    });

})(jQuery);

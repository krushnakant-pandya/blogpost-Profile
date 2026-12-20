/*
* Krushnakant Profile - theme script
* Based on: Resume / CV / vCard Template v2.5 by lmpixels (pages-switcher.js + main.js)
* Adapted for Blogger:
*  - hash-based subpage switching runs on the homepage only (where .subpages exists)
*  - unknown hashes (#comments, #more, ...) fall back to the first subpage instead of throwing
*  - the portfolio detail panel renders from the Blogger feed (window.KKPortfolio) instead of AJAX .html files
*  - PHP contact form + validator removed (Blogger ContactForm widget is used)
*  - menu links, mobile header, map address, share links and copyright year are filled in from the page
*/

var KKConfig = window.KKConfig || {};
// Values provided by the template: <body data-home="..."> and <link rel="canonical">
KKConfig.homeUrl = KKConfig.homeUrl || (document.body && document.body.getAttribute('data-home')) || '/';
(function () {
    var canonical = document.querySelector('link[rel="canonical"]');
    if (canonical && !KKConfig.postUrl) {
        KKConfig.postUrl = canonical.getAttribute('href');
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
        if (slug && window.KKPortfolio && KKPortfolio.has(slug)) {
            showContent(KKPortfolio.render(slug));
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
        var configured = $pageTrigger && $pageTrigger.attr('data-animation') || KKConfig.animation,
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

    // Blog sidebar tabs (Popular / Recent / Category). The "Blog: Sidebar Tabs" section is
    // rendered once at the end of the page: move it into the Blog subpage (homepage) or beside
    // the posts (listing and post pages), then turn each of its gadgets into a tab.
    function sideTabs_init() {
        var $side = $('#blog-side'),
            $mag = $('.kk-mag'),
            $slot = $mag.length ? $mag : $('.kk-inner-side'),
            $panes = $side.children('.widget'),
            $nav = $('<ul class="kk-side-nav"></ul>');

        if (!$side.length || !$slot.length || !$panes.length) {
            $mag.addClass('kk-mag-no-side');
            $('.kk-inner-side').remove();
            $side.closest('.kk-side-holder').remove();
            return;
        }
        $side.appendTo($slot);
        $('.kk-side-holder').remove();
        $('.kk-inner-cols').addClass('kk-has-side');

        $panes.each(function (i) {
            var title = $.trim($(this).find('.kk-side-title').first().text()) || ('Tab ' + (i + 1));
            $nav.append($('<li><a href="#"></a></li>').toggleClass('active', i === 0).children('a').text(title).end());
            $(this).toggleClass('kk-side-active', i === 0);
        });
        $side.addClass('kk-tabbed').prepend($nav);
        $nav.on('click', 'a', function (e) {
            e.preventDefault();
            var i = $(this).parent().index();
            $nav.children().removeClass('active').eq(i).addClass('active');
            $panes.removeClass('kk-side-active').eq(i).addClass('kk-side-active');
        });
    }

    // Latest posts from the blog's own feed, fetched once for the "Recent" tab and the label menu
    var blogFeed = null;
    function getBlogFeed() {
        if (!blogFeed) {
            blogFeed = $.ajax({
                url: '/feeds/posts/default?alt=json&max-results=50',
                dataType: 'json',
                cache: true
            });
        }
        return blogFeed;
    }
    function feedLabels(e) {
        return $.map(e.category || [], function (c) { return c.term; });
    }

    // "Recent" side tab: latest posts (not portfolio posts)
    function sideRecent_init() {
        var $box = $('.kk-side-recent'),
            count = parseInt(KKConfig.sideRecentPosts, 10) || 5,
            skip = KKConfig.portfolioLabel || 'Portfolio',
            months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

        if (!$box.length) {
            return;
        }
        getBlogFeed().done(function (data) {
            var $list = $('<div></div>');
            $.each((data.feed && data.feed.entry) || [], function (_, e) {
                var url = '', thumb, d, $item, i;
                if ($.inArray(skip, feedLabels(e)) !== -1 || $list.children().length >= count) {
                    return;
                }
                for (i = 0; i < (e.link || []).length; i++) {
                    if (e.link[i].rel === 'alternate') { url = e.link[i].href; }
                }
                thumb = (e.media$thumbnail && e.media$thumbnail.url ||
                        (((e.content && e.content.$t) || (e.summary && e.summary.$t) || '').match(/<img[^>]+src=(["'])(.*?)\1/i) || [])[2] || '').replace(/\/s\d+(-c)?\//, '/s160-c/').replace(/=s\d+(-c)?$/, '=s160-c');
                d = new Date(e.published && e.published.$t);
                $item = $('<div class="kk-pop-item"></div>');
                if (thumb) {
                    $item.append($('<a class="kk-pop-thumb"></a>').attr('href', url).append($('<img alt="" loading="lazy"/>').attr('src', thumb)));
                }
                $item.append($('<h4 class="kk-pop-title"></h4>').append($('<a></a>').attr('href', url).text((e.title && e.title.$t) || '')));
                if (!isNaN(d.getTime())) {
                    $item.append($('<span class="kk-mag-date"></span>').text(' ' + months[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear()).prepend('<i class="far fa-clock"></i>'));
                }
                $list.append($item);
            });
            $box.html($list.children().length ? $list.children() : '<p class="kk-feed-status">No posts yet.</p>');
        }).fail(function () {
            $box.html('<p class="kk-feed-status">Posts could not be loaded.</p>');
        });
    }

    // Label menu on listing and post pages: the same labels as the Blog subpage tabs
    // (KKConfig.blogTabs, or the 4 most-used labels), linking to each label's page.
    // The current label (label page, or the post's label) is highlighted.
    function blogMenu_init() {
        var $menu = $('.kk-blog-menu'),
            skip = KKConfig.portfolioLabel || 'Portfolio',
            current = '';

        if (!$menu.length) {
            return;
        }
        var m = location.pathname.match(/\/search\/label\/([^\/?#]+)/);
        if (m) {
            current = decodeURIComponent(m[1].replace(/\+/g, ' '));
        } else {
            current = $('.kk-crumb-label').attr('data-label') || '';
        }

        function draw(labels) {
            if (current && current !== skip && $.inArray(current, labels) === -1) {
                labels = labels.concat([current]);
            }
            if (!labels.length) {
                $menu.closest('.kk-blog-bar').remove();
                return;
            }
            $menu.html('');
            $.each(labels, function (_, l) {
                $menu.append($('<li></li>').toggleClass('active', l === current)
                    .append($('<a></a>').attr('href', '/search/label/' + encodeURIComponent(l)).text(l)));
            });
        }

        if ($.isArray(KKConfig.blogTabs) && KKConfig.blogTabs.length) {
            draw(KKConfig.blogTabs.slice());
            return;
        }
        getBlogFeed().done(function (data) {
            var count = {}, list = [];
            $.each((data.feed && data.feed.entry) || [], function (_, e) {
                var labels = feedLabels(e);
                if ($.inArray(skip, labels) !== -1) {
                    return;
                }
                $.each(labels, function (_, l) {
                    if (!count[l]) {
                        count[l] = 0;
                        list.push(l);
                    }
                    count[l]++;
                });
            });
            draw(list.sort(function (a, b) {
                return count[b] - count[a] || a.localeCompare(b);
            }).slice(0, 4));
        }).fail(function () {
            draw([]);
        });
    }

    window.KKLayout = {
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
            home = KKConfig.homeUrl || '/';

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

        // Drop repeated menu items (same link), e.g. a leftover "Contact" kept in Blogger's saved Main Menu
        var seen = {};
        $('.site-main-menu > li').each(function () {
            var key = ($(this).children('a').attr('href') || '').toLowerCase();
            if (!key) return;
            if (seen[key]) {
                $(this).remove();
            } else {
                seen[key] = true;
            }
        });
    }

    // Share buttons: <a class="btn" data-share="facebook|twitter|linkedin|whatsapp|email">
    function initShareButtons() {
        var url = encodeURIComponent((KKConfig.postUrl || location.href.split('#')[0])),
            title = encodeURIComponent(KKConfig.postTitle || document.title),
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

    // Resume: one gadget per section, shown one at a time, chosen from the menu on the right.
    // Menu label = gadget title (its .block-title heading); menu order = gadget order in Layout.
    // The "Resume: Download CV" gadget's link becomes the last menu item.
    function initResumeTabs() {
        var $wrap = $('.resume-tabs'),
            $nav = $wrap.find('.resume-nav'),
            $widgets = $wrap.find('.resume-sections .widget'),
            $tabs = $(),
            $panels = $(),
            pad = function (n) { return (n < 10 ? '0' : '') + n; };

        if (!$wrap.length || !$nav.length) {
            return;
        }

        $widgets.each(function () {
            var $w = $(this),
                title = $.trim($w.find('.block-title h3').first().text());
            if (!title) {
                return; // untitled gadgets are not menu items and stay visible
            }
            var n = $panels.length + 1,
                id = 'kk-resume-' + n;
            $w.attr({ id: $w.attr('id') || id, role: 'tabpanel' }).addClass('kk-tab-panel');
            var $tab = $('<button type="button" class="resume-nav-item" role="tab"></button>')
                .attr('aria-controls', $w.attr('id'))
                .append('<span class="rn-num">' + pad(n) + '</span>')
                .append($('<span class="rn-label"></span>').text(title));
            $w.attr('aria-label', title);
            $nav.append($tab);
            $tabs = $tabs.add($tab);
            $panels = $panels.add($w);
        });

        if (!$panels.length) {
            return;
        }
        $nav.attr('role', 'tablist').attr('aria-orientation', 'vertical');

        // Download CV link -> last menu item
        var $cv = $wrap.find('.resume-cv a').first();
        if ($cv.length) {
            var href = $.trim($cv.attr('href') || ''),
                unset = !href || href === '#',
                $item = $('<a class="resume-nav-item resume-nav-cv"></a>')
                    .attr('href', unset ? '#' : href)
                    .append('<span class="rn-num">' + pad($panels.length + 1) + '</span>')
                    .append($('<span class="rn-label"></span>').text($.trim($cv.text()) || 'Download CV'))
                    .append('<i class="fas fa-download rn-icon" aria-hidden="true"></i>');
            if (unset) {
                $item.addClass('is-unset').attr('title', 'CV link not set').on('click', function (e) {
                    e.preventDefault();
                });
            } else {
                $item.attr({ target: '_blank', rel: 'noopener' });
            }
            $nav.append('<span class="resume-nav-divider" aria-hidden="true"></span>').append($item);
            $wrap.find('.resume-cv').addClass('kk-cv-moved');
        }

        function select(i, focus) {
            var $panel = $panels.eq(i);
            $tabs.removeClass('active').attr({ 'aria-selected': 'false', tabindex: '-1' });
            $tabs.eq(i).addClass('active').attr({ 'aria-selected': 'true', tabindex: '0' });
            if (focus) {
                $tabs.eq(i).trigger('focus');
            }
            $panels.not($panel).addClass('kk-tab-hidden').removeClass('kk-tab-in');
            $panel.removeClass('kk-tab-hidden kk-tab-in');
            void $panel[0].offsetWidth; // restart the fade-in animation
            $panel.addClass('kk-tab-in');
            // Carousels measure 0 px while hidden: resize them now that they are visible
            $panel.find('.owl-carousel').trigger('refresh.owl.carousel');
        }

        $nav.on('click', 'button.resume-nav-item', function () {
            select($tabs.index(this));
            var $page = $wrap.closest('.pt-page'),
                top = $wrap.offset().top - $page.offset().top + $page.scrollTop() - 20;
            if ($page.scrollTop() > top) {
                $page.stop().animate({ scrollTop: top }, 300);
            }
        }).on('keydown', 'button.resume-nav-item', function (e) {
            var i = $tabs.index(this),
                last = $tabs.length - 1,
                next = null;
            if (e.which === 40 || e.which === 39) { next = i === last ? 0 : i + 1; }      // down / right
            else if (e.which === 38 || e.which === 37) { next = i === 0 ? last : i - 1; } // up / left
            else if (e.which === 36) { next = 0; }                                       // home
            else if (e.which === 35) { next = last; }                                    // end
            if (next !== null) {
                e.preventDefault();
                select(next, true);
            }
        });

        $wrap.addClass('kk-tabs-ready');
        select(0);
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

        // About Me: hide the blocks area under the photo/intro while none of its gadgets
        // has anything to show (e.g. only the commented-out Clients example).
        $('.about-blocks').each(function () {
            var hasContent = $(this).find('.widget').filter(function () {
                var $w = $(this).clone();
                $w.find('.widget-item-control, script, style').remove();
                return $.trim($w.text()).length > 0 || $w.find('img, iframe, video, svg').length > 0;
            }).length > 0;
            if (!hasContent) {
                $(this).closest('.section-inner').addClass('kk-empty');
            }
        });

        // Mobile header mirrors the sidebar photo
        var photo = $('.my-photo img').attr('src');
        if (photo) {
            $('.mobile-header-image img').attr('src', photo).show();
        }

        // Copyright year
        $('.js-year').text(new Date().getFullYear());

        sideTabs_init();
        sideRecent_init();
        blogMenu_init();

        // Listing pages render masonry server-side
        if (!$('.subpages').length) {
            blog_masonry_init();
        }

        initShareButtons();
        dedupeFeaturedImage();

        // Dark / light switch (KKTheme is defined inline at the top of <body>)
        $('.kk-mode-toggle').on('click', function (e) {
            e.preventDefault();
            if (window.KKTheme) {
                KKTheme.toggle();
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

        initResumeTabs();

        // Testimonials Slider: one quote at a time, slides on its own,
        // pauses while hovered; arrows and dots for manual control.
        $(".testimonials.owl-carousel").owlCarousel({
            nav: true,
            dots: true,
            items: 1,
            loop: $(".testimonials.owl-carousel .testimonial-item").length > 1,
            navText: false,
            margin: 25,
            autoplay: true,
            autoplayTimeout: 8000,
            autoplayHoverPause: true,
            smartSpeed: 600
        });
        // Fit the slider to the quote on show (quotes differ a lot in length).
        // Owl's own autoHeight fails here because the slider starts in a hidden tab.
        $(".testimonials.owl-carousel").on('changed.owl.carousel refreshed.owl.carousel resized.owl.carousel', function (e) {
            if (e.type === 'changed' && (!e.property || e.property.name !== 'position')) { return; }
            var $item = e.type === 'changed' && e.item ? $(this).find('.owl-item').eq(e.item.index) : $(this).find('.owl-item.active').first();
            var h = $item.outerHeight();
            if (h) { $(this).find('.owl-stage-outer').css('height', h); }
        }).trigger('refresh.owl.carousel');

        // Certification: thumbnail carousel + pop-up slideshow with details.
        // Each thumbnail's title is "Name|Provider|Date line|Credential URL".
        // It is moved to data-certi so the browser doesn't show it as a tooltip.
        $('.certificates a.certi-thumb').each(function () {
            var $a = $(this);
            if ($a.attr('title')) {
                $a.attr('data-certi', $a.attr('title')).removeAttr('title');
            }
        });

        var certiOptions = {
            nav: true,
            dots: true,
            items: 2,
            loop: false, // no cloned items, so the pop-up gallery has no duplicates
            navText: false,
            margin: 15,
            responsive: {
                0: { items: 1 },
                480: { items: 2 }
            }
        };

        // Tag badges + filter buttons (ul.certi-filters, data-filter = a tag or "all").
        // Each certi-item lists its tags in data-tags="Technical, Managerial".
        function certiTags($item) {
            return $.map(($item.attr('data-tags') || '').split(','), function (t) {
                t = $.trim(t);
                return t ? t : null;
            });
        }

        $('.certificates.owl-carousel').each(function () {
            var $car = $(this),
                $items = $car.children('.certi-item'),
                $filters = $car.closest('.widget').find('.certi-filters');

            $items.each(function () {
                var tags = certiTags($(this)), $box;
                if (!tags.length) { return; }
                $box = $('<div class="certi-tags"></div>');
                $.each(tags, function (i, t) {
                    $box.append($('<span class="certi-tag"></span>').text(t));
                });
                $(this).find('.certi-content').append($box);
            });

            if (!$filters.length) { return; }

            $filters.on('click', 'a[data-filter]', function (e) {
                e.preventDefault();
                var $li = $(this).parent(),
                    want = $.trim($(this).attr('data-filter') || 'all').toLowerCase(),
                    $match;
                if ($li.hasClass('active')) { return; }
                $li.addClass('active').siblings().removeClass('active');

                $match = want === 'all' ? $items : $items.filter(function () {
                    return $.inArray(want, $.map(certiTags($(this)), function (t) { return t.toLowerCase(); })) !== -1;
                });

                // Rebuild the carousel with the matching certificates only; the pop-up
                // gallery follows automatically (it uses the thumbnails in the carousel).
                $car.trigger('destroy.owl.carousel');
                $items.detach();
                $car.siblings('.certi-empty').remove();
                if ($match.length) {
                    $car.append($match).owlCarousel(certiOptions);
                } else {
                    $car.after('<p class="certi-empty">No certificates for this tag yet.</p>');
                }
                $car.removeClass('kk-tab-in');
                void $car[0].offsetWidth; // restart the fade
                $car.addClass('kk-tab-in');
            });
        });

        $(".certificates.owl-carousel").imagesLoaded().owlCarousel(certiOptions);

        function certiEsc(s) {
            return String(s).replace(/[&<>"']/g, function (c) {
                return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
            });
        }

        $('.certificates').each(function () {
            $(this).magnificPopup({
                delegate: 'a.certi-thumb',
                type: 'image',
                removalDelay: 300,
                mainClass: 'mfp-fade',
                gallery: {
                    enabled: true,
                    tCounter: '%curr% / %total%'
                },
                image: {
                    titleSrc: function (item) {
                        var parts = (item.el.attr('data-certi') || '').split('|'),
                            name = parts[0] || '',
                            provider = parts[1] || '',
                            date = parts[2] || '',
                            url = $.trim(parts[3] || ''),
                            html = '<div class="certi-caption">';
                        if (name) { html += '<div class="certi-caption-title">' + certiEsc(name) + '</div>'; }
                        if (provider) { html += '<div class="certi-caption-provider">' + certiEsc(provider) + '</div>'; }
                        if (date) { html += '<div class="certi-caption-date">' + certiEsc(date) + '</div>'; }
                        if (/^https?:\/\//i.test(url)) {
                            html += '<a class="certi-caption-link" href="' + certiEsc(url) + '" target="_blank" rel="noopener">View credential</a>';
                        }
                        return html + '</div>';
                    }
                }
            });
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

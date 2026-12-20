/*
* Krushnakant Profile - feed renderer
* Fills the homepage Portfolio and Blog subpages from the blog's own JSON feed.
*
*  Portfolio: posts labelled KKConfig.portfolioLabel (default "Portfolio").
*             Every other label on those posts becomes a filter button.
*  Blog:      label tabs (KKConfig.blogTabs) and a "Recent Post" list of the latest
*             non-portfolio posts (KKConfig.blogPosts). The Popular / Recent / Category
*             tabs beside them are Blogger gadgets, set up by theme.js.
*
* Exposes window.KKPortfolio = { has(slug), render(slug) } for the detail panel in theme.js.
*/
(function ($) {
"use strict";

    var cfg = window.KKConfig || {},
        portfolioLabel = cfg.portfolioLabel || 'Portfolio',
        blogCount = parseInt(cfg.blogPosts, 10) || 6,
        tabCount = parseInt(cfg.blogTabPosts, 10) || 4,
        items = {},
        order = [];

    if (!$('.subpages').length) {
        return; // homepage only
    }

    /* ---------- helpers ---------- */
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function slugify(s) {
        return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    }

    function parseHtml(html) {
        // DOMParser builds an inert document: no scripts run, no images load
        return new DOMParser().parseFromString('<div>' + (html || '') + '</div>', 'text/html').body.firstChild;
    }

    function resize(url, size) {
        if (!url) {
            return '';
        }
        // Blogger image URLs: .../s72-c/photo.jpg  or  ...=s72-c
        return url
            .replace(/\/s\d+(-[a-z0-9-]+)?\//, '/' + size + '/')
            .replace(/\/w\d+-h\d+(-[a-z0-9-]+)?\//, '/' + size + '/')
            .replace(/=s\d+(-[a-z0-9-]+)?$/, '=' + size)
            .replace(/=w\d+-h\d+(-[a-z0-9-]+)?$/, '=' + size);
    }

    function formatDate(iso) {
        var d = new Date(iso);
        if (isNaN(d.getTime())) {
            return '';
        }
        var m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        return ('0' + d.getDate()).slice(-2) + ' ' + m[d.getMonth()] + ' ' + d.getFullYear();
    }

    function parseEntry(e) {
        var link = '', i, content, doc, imgs = [], video = '';
        for (i = 0; i < (e.link || []).length; i++) {
            if (e.link[i].rel === 'alternate') {
                link = e.link[i].href;
            }
        }
        content = (e.content && e.content.$t) || (e.summary && e.summary.$t) || '';
        doc = parseHtml(content);

        $(doc).find('img').each(function () {
            var src = $(this).attr('src');
            if (src) {
                imgs.push(src);
            }
        });
        $(doc).find('iframe').each(function () {
            var src = $(this).attr('src') || '';
            if (!video && /youtube\.com|youtu\.be|vimeo\.com/.test(src)) {
                video = src;
            }
        });

        var labels = $.map(e.category || [], function (c) { return c.term; });
        var text = $(doc).text().replace(/\s+/g, ' ').trim();
        var thumb = (e.media$thumbnail && e.media$thumbnail.url) || imgs[0] || '';

        return {
            title: (e.title && e.title.$t) || '',
            url: link,
            slug: slugify((link.split('/').pop() || '').replace(/\.html$/, '')) || slugify(e.id.$t),
            labels: labels,
            content: content,
            text: text,
            images: imgs,
            video: video,
            thumb: thumb,
            date: formatDate(e.published && e.published.$t),
            iso: (e.published && e.published.$t) || '',
            author: (e.author && e.author[0] && e.author[0].name && e.author[0].name.$t) || ''
        };
    }

    function getFeed(path, maxResults) {
        return $.ajax({
            url: path + (path.indexOf('?') === -1 ? '?' : '&') + 'alt=json&max-results=' + maxResults,
            dataType: 'json',
            cache: true
        });
    }

    /* ---------- Portfolio ---------- */
    function renderPortfolio(entries) {
        var $grid = $('.portfolio-grid'),
            $filters = $('.portfolio-filters'),
            groups = {},
            html = [];

        $.each(entries, function (_, p) {
            var g = ['category_all'],
                cats = [];
            $.each(p.labels, function (_, l) {
                if (l === portfolioLabel) {
                    return;
                }
                g.push('category_' + slugify(l));
                groups[slugify(l)] = l;
                cats.push(l);
            });

            items[p.slug] = p;
            order.push(p.slug);

            var icon = p.video ? 'fas fa-video' : (p.images.length ? 'far fa-image' : 'far fa-file-alt');
            html.push(
                '<figure class="item standard" data-groups=\'' + esc(JSON.stringify(g)) + '\'>' +
                    '<div class="portfolio-item-img">' +
                        (p.thumb ? '<img src="' + esc(resize(p.thumb, 'w600-h450-c')) + '" alt="' + esc(p.title) + '" title="" />' : '') +
                        '<a href="' + esc(p.url) + '" class="ajax-page-load" data-slug="' + esc(p.slug) + '"></a>' +
                    '</div>' +
                    '<i class="' + icon + '"></i>' +
                    '<h4 class="name">' + esc(p.title) + '</h4>' +
                    '<span class="category">' + esc(cats.join(', ')) + '</span>' +
                '</figure>'
            );
        });

        if (!entries.length) {
            $grid.replaceWith('<p class="kk-feed-status">No projects yet. Publish a post with the label &quot;' + esc(portfolioLabel) + '&quot;.</p>');
            $filters.remove();
            return;
        }

        var f = ['<li class="active"><a class="filter btn btn-sm btn-link" data-group="category_all">All</a></li>'];
        $.each(groups, function (key, name) {
            f.push('<li><a class="filter btn btn-sm btn-link" data-group="category_' + esc(key) + '">' + esc(name) + '</a></li>');
        });
        $filters.html(f.join(''));
        $grid.html(html.join(''));

        $grid.imagesLoaded(function () {
            if (window.KKLayout) {
                KKLayout.initPortfolio();
            }
        });
    }

    /* ---------- Blog (magazine layout) ---------- */
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
                  'August', 'September', 'October', 'November', 'December'],
        DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    function dateParts(iso) {
        var d = new Date(iso);
        return isNaN(d.getTime()) ? null : d;
    }
    function shortDate(iso) { // Nov 21, 2013
        var d = dateParts(iso);
        return d ? MONTHS[d.getMonth()].substr(0, 3) + ' ' + d.getDate() + ', ' + d.getFullYear() : '';
    }
    function longDate(iso) { // Friday, November 22, 2013
        var d = dateParts(iso);
        return d ? DAYS[d.getDay()] + ', ' + MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear() : '';
    }
    function labelUrl(l) {
        return '/search/label/' + encodeURIComponent(l);
    }
    function snippet(text, n) {
        return text.length > n ? esc(text.substr(0, n).replace(/\s+\S*$/, '')) + ' &#8230;' : esc(text);
    }
    function thumb(p, size) {
        return '<a class="kk-mag-thumb" href="' + esc(p.url) + '" tabindex="-1" aria-hidden="true">' +
            (p.thumb ?
                '<img src="' + esc(resize(p.thumb, size)) + '" alt="" loading="lazy" />' :
                '<span class="kk-mag-noimg"><i class="far fa-file-alt"></i></span>') +
            '</a>';
    }
    function dateLine(text, cls) {
        return text ? '<span class="' + cls + '"><i class="far fa-clock"></i> ' + esc(text) + '</span>' : '';
    }

    // Small list: thumbnail + title + date (label tabs)
    function listHtml(posts) {
        if (!posts.length) {
            return '<p class="kk-feed-status">No posts yet.</p>';
        }
        return $.map(posts, function (p) {
            return '<div class="kk-mag-item">' + thumb(p, 's160-c') +
                '<div class="kk-mag-info">' +
                    '<h4 class="kk-mag-title"><a href="' + esc(p.url) + '">' + esc(p.title) + '</a></h4>' +
                    dateLine(shortDate(p.iso), 'kk-mag-date') +
                '</div></div>';
        }).join('');
    }

    function renderTabs(labels) {
        var $box = $('.kk-mag-tabs'),
            $body = $box.find('.kk-mag-tabbody'),
            cache = {},
            current;

        if (!labels.length) {
            $box.remove();
            $('.kk-mag-wrap .kk-blog-bar').remove();
            return;
        }

        function show(label) {
            current = label;
            if (cache[label]) {
                $body.html(cache[label]);
                return;
            }
            $body.html('<p class="kk-feed-status">Loading posts&#8230;</p>');
            getFeed('/feeds/posts/default/-/' + encodeURIComponent(label), tabCount)
                .done(function (data) {
                    cache[label] = listHtml($.map((data.feed && data.feed.entry) || [], parseEntry));
                    if (current === label) {
                        $body.html(cache[label]);
                    }
                })
                .fail(function () {
                    if (current === label) {
                        $body.html('<p class="kk-feed-status">Posts could not be loaded.</p>');
                    }
                });
        }

        // The menu sits in the pinned bar above the grid: a click also scrolls back to the list
        $('.kk-mag-wrap .kk-blog-bar .kk-mag-tabnav').html($.map(labels, function (l, i) {
            return '<li' + (i ? '' : ' class="active"') + '><a href="' + esc(labelUrl(l)) + '" data-label="' + esc(l) + '">' + esc(l) + '</a></li>';
        }).join('')).on('click', 'a', function (e) {
            e.preventDefault();
            $(this).parent().addClass('active').siblings().removeClass('active');
            show($(this).attr('data-label'));
            var $page = $box.closest('.pt-page'),
                $bar = $('.kk-mag-wrap .kk-blog-bar'),
                top = $box.offset().top - $page.offset().top + $page.scrollTop() - $bar.outerHeight() - 10;
            if ($page.length && $page.scrollTop() > top) {
                $page.stop().animate({ scrollTop: top }, 300);
            }
        });
        show(labels[0]);
    }

    function renderRecent(posts) {
        var $list = $('.kk-mag-recent-list');
        if (!posts.length) {
            $list.html('<p class="kk-feed-status">No posts yet.</p>');
            return;
        }
        $list.html($.map(posts, function (p) {
            var cat = p.labels[0] || '';
            return '<article class="kk-mag-post">' + thumb(p, 'w480-h360-c') +
                '<div class="kk-mag-info">' +
                    (cat ? '<a class="kk-mag-cat" href="' + esc(labelUrl(cat)) + '">' + esc(cat) + '</a>' : '') +
                    '<h4 class="kk-mag-title"><a href="' + esc(p.url) + '">' + esc(p.title) + '</a></h4>' +
                    dateLine(longDate(p.iso), 'kk-mag-date') +
                    '<p class="kk-mag-snippet">' + snippet(p.text, 150) + '</p>' +
                '</div></article>';
        }).join(''));
    }

    // Labels by number of (non-portfolio) posts, most used first
    function topLabels(posts) {
        var count = {}, list = [];
        $.each(posts, function (_, p) {
            $.each(p.labels, function (_, l) {
                if (l !== portfolioLabel) {
                    if (!count[l]) {
                        count[l] = 0;
                        list.push(l);
                    }
                    count[l]++;
                }
            });
        });
        return list.sort(function (a, b) {
            return count[b] - count[a] || a.localeCompare(b);
        });
    }

    function renderBlog(posts) {
        var ranked = topLabels(posts),
            tabs = $.isArray(cfg.blogTabs) && cfg.blogTabs.length ? cfg.blogTabs : ranked.slice(0, 4);

        renderTabs(tabs);
        renderRecent(posts.slice(0, blogCount));
    }

    /* ---------- Detail panel (used by theme.js) ---------- */
    window.KKPortfolio = {
        has: function (slug) {
            return !!items[slug];
        },
        render: function (slug) {
            var p = items[slug],
                idx = $.inArray(slug, order),
                prev = order[(idx - 1 + order.length) % order.length],
                next = order[(idx + 1) % order.length],
                media = '',
                tags = '',
                text;

            if (p.video) {
                media = '<div class="portfolio-page-video embed-responsive embed-responsive-16by9">' +
                            '<iframe class="embed-responsive-item" src="' + esc(p.video) + '" allowfullscreen></iframe>' +
                        '</div>';
            } else if (p.images.length > 1) {
                media = '<div class="owl-carousel portfolio-page-carousel">' +
                    $.map(p.images, function (src) {
                        return '<div class="item"><img src="' + esc(resize(src, 's1200')) + '" alt="" /></div>';
                    }).join('') + '</div>';
            } else if (p.images.length === 1) {
                media = '<div class="portfolio-page-image"><img src="' + esc(resize(p.images[0], 's1200')) + '" alt="' + esc(p.title) + '" /></div>';
            }

            $.each(p.labels, function (_, l) {
                if (l !== portfolioLabel) {
                    tags += '<li><a href="/search/label/' + encodeURIComponent(l) + '">' + esc(l) + '</a></li>';
                }
            });

            text = p.text.length > 600 ?
                esc(p.text.substr(0, 600).replace(/\s+\S*$/, '')) + '&#8230;' :
                esc(p.text);

            return '<div id="ajax-page" class="ajax-page-content"><div class="ajax-page-wrapper">' +
                '<div class="ajax-page-nav">' +
                    '<div class="nav-item ajax-page-prev-next">' +
                        '<a class="ajax-page-load" href="' + esc(items[prev].url) + '" data-slug="' + esc(prev) + '"><i class="lnr lnr-chevron-left"></i></a>' +
                        '<a class="ajax-page-load" href="' + esc(items[next].url) + '" data-slug="' + esc(next) + '"><i class="lnr lnr-chevron-right"></i></a>' +
                    '</div>' +
                    '<div class="nav-item ajax-page-close-button"><a id="ajax-page-close-button" href="#"><i class="lnr lnr-cross"></i></a></div>' +
                '</div>' +
                '<div class="ajax-page-title"><h1>' + esc(p.title) + '</h1></div>' +
                '<div class="row">' +
                    '<div class="col-sm-7 col-md-7 portfolio-block">' + media + '</div>' +
                    '<div class="col-sm-5 col-md-5 portfolio-block">' +
                        '<div class="project-description">' +
                            '<div class="block-title"><h3>Description</h3></div>' +
                            '<ul class="project-general-info">' +
                                (p.author ? '<li><p><i class="fa fa-user"></i> ' + esc(p.author) + '</p></li>' : '') +
                                '<li><p><i class="fa fa-globe"></i> <a href="' + esc(p.url) + '">View full project</a></p></li>' +
                                (p.date ? '<li><p><i class="fa fa-calendar"></i> ' + esc(p.date) + '</p></li>' : '') +
                            '</ul>' +
                            '<p class="text-justify post-text">' + text + '</p>' +
                            (tags ? '<div class="tags-block"><div class="block-title"><h3>Categories</h3></div><ul class="tags">' + tags + '</ul></div>' : '') +
                        '</div>' +
                    '</div>' +
                '</div>' +
            '</div></div>';
        }
    };

    /* ---------- Load ---------- */
    getFeed('/feeds/posts/default/-/' + encodeURIComponent(portfolioLabel), 50)
        .done(function (data) {
            renderPortfolio($.map((data.feed && data.feed.entry) || [], parseEntry));
            if (window.PageTransitions && PageTransitions.refresh) {
                PageTransitions.refresh(); // open #portfolio/slug deep links
            }
        })
        .fail(function () {
            $('.portfolio-grid').html('<p class="kk-feed-status">Projects could not be loaded.</p>');
        });

    getFeed('/feeds/posts/default', Math.max(blogCount + 25, 50))
        .done(function (data) {
            renderBlog($.grep($.map((data.feed && data.feed.entry) || [], parseEntry), function (p) {
                return $.inArray(portfolioLabel, p.labels) === -1;
            }));
        })
        .fail(function () {
            $('.kk-mag-tabs, .kk-mag-wrap .kk-blog-bar').remove();
            $('.kk-mag-recent-list').html('<p class="kk-feed-status">Posts could not be loaded.</p>');
        });

})(jQuery);

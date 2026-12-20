/*
* Kerge for Blogger - feed renderer
* Fills the homepage Portfolio and Blog subpages from the blog's own JSON feed.
*
*  Portfolio: posts labelled KergeConfig.portfolioLabel (default "Portfolio").
*             Every other label on those posts becomes a filter button.
*  Blog:      latest posts that are NOT portfolio posts (KergeConfig.blogPosts, default 6).
*
* Exposes window.KergePortfolio = { has(slug), render(slug) } for the detail panel in theme.js.
*/
(function ($) {
"use strict";

    var cfg = window.KergeConfig || {},
        portfolioLabel = cfg.portfolioLabel || 'Portfolio',
        blogCount = parseInt(cfg.blogPosts, 10) || 6,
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
            $grid.replaceWith('<p class="kerge-feed-status">No projects yet. Publish a post with the label &quot;' + esc(portfolioLabel) + '&quot;.</p>');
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
            if (window.KergeLayout) {
                KergeLayout.initPortfolio();
            }
        });
    }

    /* ---------- Blog cards ---------- */
    function renderBlog(entries) {
        var $wrap = $('.blog-masonry'),
            html = [];

        if (!entries.length) {
            $wrap.replaceWith('<p class="kerge-feed-status">No posts yet.</p>');
            return;
        }

        $.each(entries, function (i, p) {
            var cat = p.labels[0] || '';
            html.push(
                '<div class="item post-' + (i + 1) + (p.thumb ? '' : ' no-image') + '">' +
                    '<div class="blog-card">' +
                        '<div class="media-block">' +
                            (cat ? '<div class="category"><a href="/search/label/' + encodeURIComponent(cat) + '" title="View all posts in ' + esc(cat) + '">' + esc(cat) + '</a></div>' : '') +
                            '<a href="' + esc(p.url) + '">' +
                                (p.thumb ? '<img src="' + esc(resize(p.thumb, 'w640')) + '" class="size-blog-masonry-image-two-c" alt="' + esc(p.title) + '" title="" />' : '') +
                                '<div class="mask"></div>' +
                            '</a>' +
                        '</div>' +
                        '<div class="post-info">' +
                            '<div class="post-date">' + esc(p.date) + '</div>' +
                            '<a href="' + esc(p.url) + '"><h4 class="blog-item-title">' + esc(p.title) + '</h4></a>' +
                        '</div>' +
                    '</div>' +
                '</div>'
            );
        });

        $wrap.html(html.join(''));
        if (window.KergeLayout) {
            KergeLayout.initBlog();
        }
    }

    /* ---------- Detail panel (used by theme.js) ---------- */
    window.KergePortfolio = {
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
            $('.portfolio-grid').html('<p class="kerge-feed-status">Projects could not be loaded.</p>');
        });

    getFeed('/feeds/posts/default', blogCount + 25)
        .done(function (data) {
            var posts = $.grep($.map((data.feed && data.feed.entry) || [], parseEntry), function (p) {
                return $.inArray(portfolioLabel, p.labels) === -1;
            });
            renderBlog(posts.slice(0, blogCount));
        })
        .fail(function () {
            $('.blog-masonry').html('<p class="kerge-feed-status">Posts could not be loaded.</p>');
        });

})(jQuery);

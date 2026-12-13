// @ts-check
// 使用 `@type` JSDoc 注解可以启用编辑器自动补全和类型检查
// 有多种等效的方式声明你的 Docusaurus 配置
// 参考：https://docusaurus.io/docs/api/docusaurus-config

import {themes as prismThemes} from 'prism-react-renderer';

/** @type {import('@docusaurus/types').Config} */
const config = {
    // 网站标题
    title: '季冠臣 · 个人数字名片',
    // 网站副标题
    tagline: '高级 Java 后端工程师 · AI 工程方向',
    // 网站的 favicon 图标路径
    favicon: 'img/favicon.ico',

    // 设置站点的生产 URL
    url: 'https://blog.jiguanchen.space',
    // 设置网站的基本路径
    baseUrl: '/',

    // GitHub Pages 部署配置
    // 如果不是使用 GitHub Pages，可以忽略这些配置
    organizationName: 'Jachen99', // GitHub 组织或用户名
    projectName: 'Jachen99.github.io', // GitHub 仓库名

    // 配置对错误链接的处理方式
    onBrokenLinks: 'throw', // 遇到错误链接抛出异常
    onBrokenMarkdownLinks: 'warn', // 遇到错误 Markdown 链接发出警告
    deploymentBranch: 'gh-pages-V4', // GitHub Pages 静态产物分支

    // 配置网站的默认语言
    i18n: {
        defaultLocale: 'zh-Hans', // 默认语言设为简体中文
        locales: ['zh-Hans'], // 仅支持简体中文
    },

    plugins: ['./plugins/blog-catalog.mjs'],
    headTags: [{
        tagName: 'link',
        attributes: {
            rel: 'search', type: 'application/opensearchdescription+xml',
            title: '季冠臣 · 个人数字名片', href: '/opensearch.xml',
        },
    }],

    presets: [
        [
            'classic',
            /** @type {import('@docusaurus/preset-classic').Options} */
            ({
                // The public site never loads the local documentation plugin.
                docs: false,
                sitemap: {ignorePatterns: ['/guestbook']},
                blog: {
                    showReadingTime: true, // 显示博客文章的阅读时长
                    feedOptions: {
                        type: ['rss', 'atom'], // 提供 RSS 和 Atom 订阅源
                        xslt: true, // 使用 XSLT 样式
                    },
                    editUrl: 'https://github.com/Jachen99/Jachen99.github.io/edit/codex/personal-card-v1/', // GitHub 上博客编辑链接

                    // 修改博客配置
                    blogTitle: '我的个人博客', // 博客标题
                    blogDescription: '分享技术心得与生活记录。', // 博客描述
                    postsPerPage: 10,
                    blogSidebarTitle: '近期文章', // 修改侧边栏标题
                    blogSidebarCount: 5,

                    // 博客最佳实践相关警告
                    onInlineTags: 'warn',
                    onInlineAuthors: 'warn',
                    onUntruncatedBlogPosts: 'warn',
                },
                theme: {
                    customCss: './src/css/custom.css', // 自定义 CSS 文件路径
                },
            }),
        ],
    ],


    themeConfig: {
        metadata: [{name: 'keywords', content: '季冠臣, Java 后端工程师, AI 工程, 搜索, Elasticsearch, 数据工程, 个人简历'}],
        tableOfContents: {
          minHeadingLevel: 2,
          maxHeadingLevel: 4,
        },
        // 评论区配置
        giscus: {
            repo: 'Jachen99/Jachen99.github.io',
            repoId: 'R_kgDONLPkoQ',
            category: 'General',
            categoryId: 'DIC_kwDONLPkoc4CkSvv',
            mapping: 'title',
            lang: 'zh-CN',
        },

        // 配置浅色和暗黑模式
        colorMode: {
                defaultMode: 'light', // 默认清新浅色模式
            disableSwitch: false, // 允许用户切换配色模式
                respectPrefersColorScheme: false, // 首次访问固定浅色，仍允许手动切换
        },
        // 社交分享图像
        image: 'img/docusaurus-social-card.jpg',
        navbar: {
            title: 'JGC / DIGITAL SELF',
            logo: {alt: '', src: 'img/logo.svg'},
            items: [
                {href: '/#about', label: '关于我', position: 'left'},
                {href: '/#skills', label: '能力矩阵', position: 'left'},
                {href: '/#human', label: '代码之外', position: 'left'},
                {href: '/#notes', label: '精选随笔', position: 'left'},
                {to: '/blog', label: '博客库', position: 'left', className: 'nav-blog'},
                {type: 'search', position: 'right', className: 'nav-search'},
                {
                    href: 'https://github.com/Jachen99/Jachen99.github.io',
                    label: 'GitHub',
                    position: 'right',
                },
            ],
        },
        footer: {
            links: [
                {
                    title: '个人主页',
                    items: [
                        {label: '关于我', href: '/#about'},
                        {label: '能力矩阵', href: '/#skills'},
                        {label: '代码之外', href: '/#human'},
                        {label: '精选随笔', href: '/#notes'},
                    ],
                },
                {
                    title: '文章浏览',
                    items: [
                        {label: '博客库', to: '/blog'},
                        {label: '文章标签', to: 'pathname:///blog/tags/', target: '_self'},
                        {label: '文章归档', to: '/blog/archive'},
                    ],
                },
                {
                    title: '更多链接',
                    items: [
                        {label: '搜索文章', to: '/search'},
                        {label: 'GitHub', href: 'https://github.com/Jachen99'},
                    ],
                },
            ],
            copyright: `© ${new Date().getFullYear()} 季冠臣`,
        },
        // Prism 代码高亮配置
        prism: {
            theme: prismThemes.github, // 浅色模式主题
            darkTheme: prismThemes.dracula, // 暗黑模式主题
        },
    },
};

export default config;

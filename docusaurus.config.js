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

    presets: [
        [
            'classic',
            /** @type {import('@docusaurus/preset-classic').Options} */
            ({
                docs: {
                    sidebarPath: './sidebars.js', // 文档侧边栏配置文件路径
                    editUrl: 'https://github.com/Jachen99/Jachen99.github.io/tree/V3.0.0/', // GitHub 上文档编辑链接
                },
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
                    postsPerPage: 10, // 显示所有文章在单页中
                    blogSidebarTitle: '近期文章', // 修改侧边栏标题
                    blogSidebarCount: 5, // 侧边栏展示所有文章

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

        // 搜索框配置
        algolia: {
            // Algolia 提供的应用 ID
            appId: 'R5YDTJ851V',

            //  公开 API 密钥：提交它没有危险
            apiKey: '4fa60c7a4ce4335207d307bff2c8f1c0',

            indexName: 'jiguanchen',

            // 可选：见下文
            contextualSearch: true,

            // 可选：默认启用的搜索页路径（传递 `false` 以禁用它）
            searchPagePath: 'search',

            // 可选：Docsearch 的 insights 功能是否启用（默认为 `false`）
            insights: false,

            // 每天凌晨1点进行爬取
            schedule: 'every 1 day at 1:00 am',

            //... 其他 Algolia 参数
        },

        // 配置浅色和暗黑模式
        colorMode: {
                defaultMode: 'light', // 默认清新浅色模式
            disableSwitch: false, // 允许用户切换配色模式
                respectPrefersColorScheme: false, // 首次访问固定浅色，仍允许手动切换
        },
        // 社交分享图像
        image: 'img/docusaurus-social-card.jpg',
        // 导航栏配置
        navbar: {
            title: 'JGC / DIGITAL SELF', // 导航栏标题
            logo: {
                alt: 'My Site Logo', // Logo 的替代文本
                src: 'img/logo.svg', // Logo 路径
            },
            items: [
                {
                    type: 'search',
                    position: 'right',
                },
                    {href: '/#about', label: '关于我', position: 'right'},
                    {href: '/#skills', label: '能力矩阵', position: 'right'},
                    {href: '/#human', label: '生活之外', position: 'right'},
                    {href: '/#notes', label: '精选随笔', position: 'right'},
                    {to: '/blog', label: '博客库', position: 'right'},
                {
                    href: 'https://github.com/Jachen99/Jachen99.github.io',
                    label: 'GitHub',
                    position: 'right',
                },
            ],
        },
        // 页脚配置
        footer: {
            style: 'dark', // 页脚样式，支持 `dark` 和 `light`
            links: [
                {
                        title: '这里是我',
                    items: [
                        {
                                label: '能力矩阵',
                                href: '/#skills',
                            },
                            {
                                label: '生活之外',
                                href: '/#human',
                        },
                    ],
                },
                {
                        title: '继续探索',
                    items: [
                        {
                                label: '精选随笔',
                                href: '/#notes',
                        },
                        {
                                label: '完整博客库',
                                to: '/blog',
                        },
                    ],
                },
                {
                    title: '更多',
                    items: [
                        {
                                label: 'GitHub',
                                href: 'https://github.com/Jachen99',
                        },
                    ],
                },
            ],
            copyright: `
                © ${new Date().getFullYear()} 季冠臣 · 保持好奇，持续构建。
            `,
        },
        // Prism 代码高亮配置
        prism: {
            theme: prismThemes.github, // 浅色模式主题
            darkTheme: prismThemes.dracula, // 暗黑模式主题
        },
    },
};

export default config;

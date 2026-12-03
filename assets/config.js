/* このファイルを編集するだけで、活動名・連絡先・制作実績を変更できます。 */
window.PORTFOLIO = {
  name: 'PORTFOLIO.', // 仮の表示名。公開前に活動名へ変更
  contacts: {
    crowdworks: '', // 自分の公開プロフィールURL（発注者のURLではありません）
    email: '', // 公開用メールアドレス（任意）
    github: '' // 自分のGitHubプロフィールURL（任意）
  },
  skills: ['HTML', 'CSS', 'JavaScript', 'Web Design', 'Responsive Design', 'AI-assisted Development'],
  services: [
    { icon:'edit', ja:'Webサイト修正', en:'Website updates', jaDesc:'既存サイトのレイアウト・表示・コンテンツの修正。', enDesc:'Layout, display and content improvements for existing websites.', price:5000 },
    { icon:'layout', ja:'LP制作', en:'Landing pages', jaDesc:'サービスや商品を伝える、スマートフォン対応の1ページサイト。', enDesc:'Mobile-friendly single-page sites for products and services.', price:25000 },
    { icon:'globe', ja:'ホームページ制作', en:'Business websites', jaDesc:'企業・店舗・個人の情報を整理したWebサイトの制作。', enDesc:'Clear, accessible websites for businesses and individuals.', price:50000 },
    { icon:'code', ja:'Webシステム開発', en:'Web development', jaDesc:'入力画面や管理画面など、用途に合わせた機能のご相談。', enDesc:'Custom forms, admin interfaces and features, scoped to your needs.', price:50000 },
    { icon:'workflow', ja:'AI・業務自動化', en:'AI & automation', jaDesc:'繰り返し作業やデータ整理を効率化する仕組みのご相談。', enDesc:'Explore ways to streamline repetitive tasks and data processing.', price:30000 },
    { icon:'cube', ja:'Minecraft関連開発', en:'Minecraft development', jaDesc:'統合版アドオンやサーバー向け機能についてのご相談。', enDesc:'Discuss Bedrock Edition add-ons and custom server features.', price:15000 }
  ],
  works: [
    /* 実際の制作物が用意できたら、下記を参考に追加。
    { title:'作品名', titleEn:'Project name', category:'Web', type:'自主制作', typeEn:'Personal project',
      summary:'作品の概要', summaryEn:'Project overview', detail:'担当範囲・使用技術・工夫した点', detailEn:'Role, technology and decisions',
      image:'assets/works/sample.webp', url:'https://your-project.example/' },
    */
  ]
};

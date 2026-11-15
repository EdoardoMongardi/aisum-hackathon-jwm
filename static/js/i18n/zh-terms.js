// Simplified Chinese names for things the server sends in English, keyed by their stable key
// (or, for occasions, by the English label). Product names, brands and people's names are never
// translated. The glossary and rules: docs/i18n.md. src/catalog.py PERSONA_ZH must match
// $personas (tests/test_cards.py checks).
export default {
  $personas: {
    golden_retriever: { name: '社牛金毛', vibe: '阳光热情，什么局都想去' },
    black_cat: { name: '高冷黑猫', vibe: '看着高冷，其实超甜' },
    certified_chill: { name: '松弛感大师', vibe: '情绪稳定，舒服最重要' },
    treat_yo_self: { name: '悦己派', vibe: '生活里的小确幸，一个都不能少' },
    main_character: { name: '主角光环', vibe: '走到哪都是高光时刻' },
    snack_goblin: { name: '零食仓鼠', vibe: '包里永远藏着零食' },
    let_them_cook: { name: '厨艺担当', vibe: '下得了厨房，也整得了活' },
    iced_coffee_era: { name: '冰美式续命党', vibe: '全靠咖啡（或抹茶）续命' },
    gym_rat: { name: '健身狂魔', vibe: '自律上头，从不翘练腿日' },
    gorpcore: { name: '山系青年', vibe: '上课也穿得像要去爬山' },
    ball_knowledge: { name: '球迷天花板', vibe: '比分数据，张口就来' },
    final_boss: { name: '游戏大魔王', vibe: '游戏场上，从没输过' },
    gadget_goblin: { name: '数码发烧友', vibe: '新出的玩意儿，第一个上手' },
    academic_weapon: { name: '学霸本霸', vibe: '图书馆常驻，成绩永远拔尖' },
    skincare_era: { name: '精致护肤党', vibe: '十步护肤，自带柔光' },
    smells_expensive: { name: '行走的香氛', vibe: '随手一搭，都是高级感' },
  },
  $tiers: {
    golden: { name: '金柯基', line: '有人要被宠坏啦' },
    silver: { name: '银柯基', line: '大方能量满满' },
    bronze: { name: '铜柯基', line: '用心之选' },
    puppy: { name: '柯基宝宝', line: '礼轻情意重' },
  },
  $ladders: { chill: '佛系', spicy: '微辣', wild: '爆辣', classic: '经典模式' },
  $occasions: {
    "Singles' Day (11/11)": '双十一（光棍节）',
    "Singles' Day": '双十一',
    'Friendsgiving / Thanksgiving': '感恩节（好友聚会）',
    'Black Friday': '黑色星期五',
    Christmas: '圣诞节',
    Hanukkah: '光明节',
    'New Year': '新年',
    Custom: '自定义',
  },
  $zodiac: {
    Aries: '白羊座', Taurus: '金牛座', Gemini: '双子座', Cancer: '巨蟹座', Leo: '狮子座', Virgo: '处女座',
    Libra: '天秤座', Scorpio: '天蝎座', Sagittarius: '射手座', Capricorn: '摩羯座', Aquarius: '水瓶座', Pisces: '双鱼座',
  },
};

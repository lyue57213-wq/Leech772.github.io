const courses = [
 {
  "title": "上学路上",
  "level": "A1",
  "lines": [
   [
    "I usually walk to school.",
    "我通常走路上学。"
   ],
   [
    "Today I woke up late and missed the bus.",
    "今天我起晚了，错过了公交车。"
   ],
   [
    "My dad drove me to school just before nine.",
    "爸爸开车送我到学校，刚好不到九点。"
   ],
   [
    "Yesterday Tom missed the train, so he took a taxi.",
    "昨天汤姆没赶上火车，于是打了出租车。"
   ]
  ],
  "qs": [
   [
    "今天他怎样到校？",
    "爸爸开车送|走路|坐公交",
    2,
    "drove me 说明是别人开车送他。"
   ],
   [
    "平时怎样到校？",
    "走路|坐地铁|骑车",
    0,
    "usually 说的是平时的习惯。"
   ],
   [
    "今天为什么没坐上公交？",
    "起晚了|车坏了|下雨了",
    1,
    "woke up late 是错过公交的原因。"
   ],
   [
    "Today I woke up late and ___ the bus.",
    "missed",
    1,
    "miss 的过去式是 missed。"
   ],
   [
    "他大约几点到校？",
    "九点前不久|九点整|九点过后",
    2,
    "just before nine 是快到九点。"
   ],
   [
    "换个人听：汤姆最后坐了什么？",
    "出租车|火车|公交车",
    3,
    "听 so 后面的结果 took a taxi。"
   ]
  ]
 },
 {
  "title": "食堂点餐",
  "level": "A1",
  "lines": [
   [
    "Could I have some rice and chicken, please?",
    "请给我一份米饭和鸡肉。"
   ],
   [
    "We have no chicken left, but the fish is fresh.",
    "鸡肉卖完了，不过鱼很新鲜。"
   ],
   [
    "Then I will take the fish and a glass of water.",
    "那我要鱼和一杯水。"
   ],
   [
    "The soup is sold out, so I will have some tea instead.",
    "汤卖完了，所以我改喝茶。"
   ]
  ],
  "qs": [
   [
    "顾客最后点了哪种主菜？",
    "鱼|鸡肉|牛肉",
    2,
    "Then 引出了改变后的订单。"
   ],
   [
    "顾客最初想吃什么？",
    "米饭和鸡肉|鱼和米饭|面条和牛肉",
    0,
    "最初的请求里有 rice and chicken。"
   ],
   [
    "为什么换主菜？",
    "鸡肉卖完了|水不够了|鱼更便宜",
    1,
    "no chicken left 表示鸡肉没有剩余。"
   ],
   [
    "We have no chicken ___, but the fish is fresh.",
    "left",
    1,
    "left 在这里是“剩下的”。"
   ],
   [
    "顾客喝什么？",
    "一杯水|茶|果汁",
    2,
    "a glass of water 是一杯水。"
   ],
   [
    "换个场景：最后喝什么？",
    "茶|汤|水",
    3,
    "instead 提示改选 tea。"
   ]
  ]
 },
 {
  "title": "课表有变",
  "level": "A1–A2",
  "lines": [
   [
    "Our English class starts at half past ten.",
    "我们的英语课十点半开始。"
   ],
   [
    "Room four is closed this morning.",
    "四号教室今天上午关闭。"
   ],
   [
    "Please bring your books to room six instead.",
    "请改带书去六号教室。"
   ],
   [
    "The science lesson is in room eight, not room six.",
    "科学课在八号教室，而非六号。"
   ]
  ],
  "qs": [
   [
    "这则通知主要提醒什么？",
    "上课地点有变|今天取消上课|改学数学",
    2,
    "instead 提示更换教室。"
   ],
   [
    "英语课几点开始？",
    "十点半|十点十五|十一点半",
    0,
    "half past ten 是十点半。"
   ],
   [
    "哪间教室关闭了？",
    "四号|六号|八号",
    1,
    "Room four 后面跟着 is closed。"
   ],
   [
    "Room four is ___ this morning.",
    "closed",
    1,
    "closed 在这里表示关闭。"
   ],
   [
    "学生需要带什么？",
    "书|午饭|雨伞",
    2,
    "bring your books 是带书。"
   ],
   [
    "科学课去几号教室？",
    "八号|六号|四号",
    3,
    "not room six 排除了六号。"
   ]
  ]
 },
 {
  "title": "找回钥匙",
  "level": "A2",
  "lines": [
   [
    "I cannot find my keys in my jacket.",
    "我在外套里找不到钥匙。"
   ],
   [
    "I put them on the kitchen table after lunch.",
    "午饭后我把钥匙放在厨房桌上了。"
   ],
   [
    "Look under the newspaper, next to the blue cup.",
    "看看报纸下面，就在蓝杯子旁边。"
   ],
   [
    "My phone was behind the clock, not under the newspaper.",
    "我的手机在钟后面，而非报纸下。"
   ]
  ],
  "qs": [
   [
    "他们在找什么？",
    "钥匙|报纸|手机",
    0,
    "my keys 是要找的物品。"
   ],
   [
    "最先在哪里找过？",
    "外套里|桌子下|包里",
    0,
    "in my jacket 表示在外套里。"
   ],
   [
    "什么时候把钥匙放在桌上？",
    "午饭后|早饭前|昨晚",
    1,
    "after lunch 说明了时间。"
   ],
   [
    "Look ___ the newspaper, next to the blue cup.",
    "under",
    2,
    "under 表示在……下面。"
   ],
   [
    "蓝杯子和报纸是什么位置关系？",
    "紧挨着|上下叠放|隔着房间",
    2,
    "next to 表示紧挨着。"
   ],
   [
    "换个物品：手机在哪里？",
    "钟后面|报纸下面|杯子里面",
    3,
    "behind the clock 才是实际位置。"
   ]
  ]
 },
 {
  "title": "在店里换衣服",
  "level": "A2",
  "lines": [
   [
    "I bought this shirt on Friday, but it is too small.",
    "我星期五买了这件衬衫，但它太小了。"
   ],
   [
    "Do you have a larger one in the same colour?",
    "你们有相同颜色的大一号吗？"
   ],
   [
    "We only have the larger size in blue at the moment.",
    "目前大一号的只有蓝色。"
   ],
   [
    "These shoes fit, but I would prefer a darker colour.",
    "这双鞋合脚，不过我想要深一点的颜色。"
   ]
  ],
  "qs": [
   [
    "顾客主要想做什么？",
    "换大一号衬衫|买一双鞋|洗衬衫",
    1,
    "a larger one 是大一号。"
   ],
   [
    "衬衫是哪天买的？",
    "星期五|星期四|星期日",
    0,
    "on Friday 是星期五。"
   ],
   [
    "顾客原本想选什么颜色？",
    "跟原来一样|蓝色|深灰",
    1,
    "in the same colour 指相同颜色。"
   ],
   [
    "It is too ___.",
    "small",
    0,
    "too small 是太小。"
   ],
   [
    "店里大一号目前有什么颜色？",
    "蓝色|红色|黑色",
    2,
    "only 和 in blue 给出限制。"
   ],
   [
    "买鞋的人想换什么？",
    "颜色|鞋码|鞋带",
    3,
    "fit 表示尺码合适，but 后才是想换的地方。"
   ]
  ]
 },
 {
  "title": "去图书馆",
  "level": "A2",
  "lines": [
   [
    "Walk past the bank and turn left at the bridge.",
    "经过银行，在桥边左转。"
   ],
   [
    "The library is opposite the station.",
    "图书馆在车站对面。"
   ],
   [
    "It closes at six, so you still have half an hour.",
    "六点关门，所以你还有半小时。"
   ],
   [
    "The museum is next to the station, on the same side of the road.",
    "博物馆在车站旁边，在马路同一侧。"
   ]
  ],
  "qs": [
   [
    "这段话在指引你去哪里？",
    "图书馆|银行|博物馆",
    1,
    "要找的是 the library。"
   ],
   [
    "在哪里左转？",
    "桥边|银行门内|车站后面",
    0,
    "at the bridge 说明转弯地点。"
   ],
   [
    "图书馆在车站哪里？",
    "对面|旁边|后面",
    1,
    "opposite 表示在对面。"
   ],
   [
    "Walk past the bank and turn ___ at the bridge.",
    "left",
    0,
    "turn left 是左转。"
   ],
   [
    "现在大约几点？",
    "五点半|六点半|五点整",
    2,
    "六点关门，还有半小时，推得五点半。"
   ],
   [
    "换个目的地：博物馆在哪一侧？",
    "和车站同侧|和车站对面|在桥下",
    3,
    "the same side 指同一侧。"
   ]
  ]
 },
 {
  "title": "周末改计划",
  "level": "A2–B1",
  "lines": [
   [
    "We were going to cycle to the lake on Saturday.",
    "我们本来打算星期六骑车去湖边。"
   ],
   [
    "The forecast says it will rain until lunchtime.",
    "天气预报说雨要下到午饭时间。"
   ],
   [
    "Let us meet at two instead and take the shorter route.",
    "那我们改为两点见，走短一点的路线。"
   ],
   [
    "If it is still raining at two, we can go swimming indoors.",
    "如果两点还在下雨，我们可以去室内游泳。"
   ]
  ],
  "qs": [
   [
    "新的骑行计划是什么？",
    "两点见面走短路线|取消整个周末的活动|早上走长路线",
    2,
    "instead 表示改动原计划。"
   ],
   [
    "原来的目的地是哪里？",
    "湖边|游泳池|山顶",
    0,
    "cycle to the lake 是骑车去湖边。"
   ],
   [
    "雨预计下到什么时候？",
    "午饭时间|下午两点|晚上",
    1,
    "until lunchtime 表示一直到午饭时间。"
   ],
   [
    "Take the ___ route.",
    "shorter",
    2,
    "两条路线比较，用 shorter。"
   ],
   [
    "为什么推迟出发？",
    "上午预计下雨|车坏了|湖边关门",
    1,
    "天气预报给出了改时间的理由。"
   ],
   [
    "什么条件下去室内游泳？",
    "两点还在下雨|两点已经晴了|骑完车后",
    3,
    "if 引导备选计划的条件。"
   ]
  ]
 },
 {
  "title": "给同学留语音",
  "level": "B1 过渡",
  "lines": [
   [
    "I finished the slides, but I have not checked the figures yet.",
    "幻灯片做完了，但我还没核对数字。"
   ],
   [
    "Could you check the figures before our meeting tomorrow?",
    "你能在明天开会前核对数字吗？"
   ],
   [
    "If you spot a mistake, send me a message rather than changing the file.",
    "如果发现错误，给我发消息，不要直接改文件。"
   ],
   [
    "Once I receive your message, I will update the file myself.",
    "一收到你的消息，我就会自己更新文件。"
   ]
  ],
  "qs": [
   [
    "说话人希望同学帮什么忙？",
    "核对数字|制作全部幻灯片|推迟会议",
    1,
    "Could you check 是具体请求。"
   ],
   [
    "哪项工作已经完成？",
    "制作幻灯片|核对数字|更新错误数据",
    0,
    "finished 和 not checked yet 是两种进度。"
   ],
   [
    "最迟什么时候核对？",
    "明天开会前|明天开会后|下周",
    1,
    "before our meeting tomorrow 给出期限。"
   ],
   [
    "I have not checked the figures ___.",
    "yet",
    0,
    "not ... yet 表示尚未完成。"
   ],
   [
    "如果发现错误，同学应怎么做？",
    "发消息|直接改文件|删掉这一页",
    2,
    "rather than 后面是被排除的做法。"
   ],
   [
    "最后由谁更新文件？",
    "说话人自己|收到留言的同学|全班",
    3,
    "I 和 myself 指同一个人。"
   ]
  ]
 }
];

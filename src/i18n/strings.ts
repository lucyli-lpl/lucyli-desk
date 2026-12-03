/**
 * Every piece of interface text, English and Chinese side by side so the two never drift apart.
 * Content (works, About, Lucia's answers, ShipLog data) lives with its data instead, also in both languages.
 */
export const STRINGS = {
  // Menu bar
  'menu.replayBoot': { en: 'Replay the welcome screen', zh: '重播开机欢迎页' },
  'menu.role': { en: 'AI Product Manager', zh: 'AI 产品经理' },
  'menu.online': { en: '{n} online', zh: '{n} 人在线' },
  'menu.liveOn': { en: 'Live cursors are on (Supabase Realtime)', zh: 'Supabase Realtime 多人实时光标已开启' },
  'menu.liveOff': { en: 'Local mode (live cursors turn on with Supabase)', zh: '本地模式（连接 Supabase 后开启多人实时光标）' },
  'menu.langSwitch': { en: 'Switch language', zh: '切换语言' },

  // Desktop
  'hero.line1': { en: 'I am Lucy,', zh: '我是 Lucy，' },
  'hero.line2': { en: 'AI PM building', zh: '做' },
  'hero.word': { en: 'agents', zh: 'Agent' },
  'hero.line2b': { en: '.', zh: ' 的 AI 产品经理。' },
  'app.works': { en: 'Works', zh: '作品集' },
  'app.shiplog': { en: 'ShipLog', zh: 'ShipLog' },
  'app.about': { en: 'About Me', zh: '关于我' },
  'app.terminal': { en: 'Lost Archive', zh: '失落档案' },
  'win.works.sub': { en: 'Portfolio Finder', zh: '作品访达' },
  'win.shiplog.sub': { en: 'Project progress & decision log', zh: '作品集项目进度 & 决策溯源' },
  'win.about.sub': { en: 'Notes', zh: '备忘录' },

  // ShipLog widget
  'widget.dockBack': { en: 'Put back in the Dock', zh: '收回到 Dock' },
  'widget.openBoard': { en: 'Open the full board', zh: '打开完整看板' },
  'widget.shipped': { en: 'shipped', zh: '已发布' },
  'widget.logs': { en: '{n} logs', zh: '{n} 条决策' },
  'widget.nowBuilding': { en: 'NOW BUILDING', zh: '正在做' },
  'widget.allShipped': { en: 'All shipped', zh: '全部已发布' },
  'dock.dragOut': { en: 'Drag up onto the desktop', zh: '向上拖出到桌面' },

  // Lucia on the desktop
  'pet.routine.run': { en: "It's morning in Shanghai, Lucy is usually out for a run", zh: '上海的早上，Lucy 一般在晨跑' },
  'pet.routine.desk': { en: 'Work hours: she is building agents and drawing flowcharts', zh: '工作时间，她在搭 agent、画流程图' },
  'pet.routine.night': { en: 'Evenings are for writing her novel', zh: '晚上是她写小说的时间' },
  'pet.routine.sleep': { en: "It's late in Shanghai, she's asleep", zh: '上海已经很晚了，她睡着了' },
  'pet.toast.dropped': { en: 'Phew, nearly got flung away', zh: '呼，差点被拎飞了' },
  'pet.toast.woke': { en: 'Hm? I am awake', zh: '嗯？醒啦' },
  'pet.toast.petted': { en: 'Hehe. Tap me to talk about Lucy', zh: '蹭蹭，点我聊聊 Lucy 吧' },
  'pet.status.sleep': { en: 'Asleep. Stroke her to wake her up', zh: '睡着了，摸摸她就会醒' },
  'pet.status.idle': { en: 'Pick me up, or tap me to visit her place', zh: '拎起我，或者点我去她家聊天' },
  'pet.greetingCta': { en: 'Tap me to visit my place, or just tear the desktop open', zh: '点我去我家坐坐，也可以直接把桌面撕开' },

  // Lucia's home
  'home.aria': { en: "Lucia's home", zh: 'Lucia 的家' },
  'home.subDay': { en: 'Sit down and talk about Lucy', zh: '坐下聊聊 Lucy 吧' },
  'home.subNight': { en: "It's night in Shanghai, you just woke her up", zh: '上海这会儿是晚上，她刚被你叫醒' },
  'home.leave': { en: 'Back to desktop', zh: '回到桌面' },
  'home.hint': { en: 'Everything in the room is clickable: each thing asks me a question', zh: '房间里的东西都可以点，点一下就是问我一个问题' },
  'home.placeholder': { en: 'Ask me something about Lucy...', zh: '问点关于 Lucy 的事...' },
  'home.send': { en: 'Send', zh: '发送' },
  'home.thinking': { en: 'Lucia is thinking', zh: 'Lucia 正在想' },
  'home.talking': { en: 'Lucia is talking', zh: 'Lucia 正在说话' },
  'home.act.write': { en: 'Lucia is scribbling in her notebook', zh: 'Lucia 趴着在本子上写写画画' },
  'home.act.hug': { en: 'Lucia is daydreaming with her plush', zh: 'Lucia 抱着毛绒发呆' },
  'home.act.eggtart': { en: 'Lucia is eating an egg tart', zh: 'Lucia 在吃蛋挞' },

  // Works
  'works.favorites': { en: 'Favorites', zh: '个人收藏' },
  'works.cat.all': { en: 'All works', zh: '全部作品' },
  'works.cat.skill': { en: 'Agent Skills', zh: 'Agent Skills' },
  'works.cat.methodology': { en: 'Methods & patterns', zh: '方法论与模式' },
  'works.cat.experiment': { en: 'Creative experiments', zh: '创意实验' },
  'works.highlight': { en: 'Product thinking', zh: '产品思考亮点' },
  'works.openGithub': { en: 'Open on GitHub', zh: '打开 GitHub 仓库' },
  'works.openPreview': { en: 'Open preview', zh: '打开桌面预览' },

  // Lost Archive
  'archive.reload': { en: 'Reload', zh: '重新加载' },
  'archive.openFull': { en: 'Open full screen', zh: '全屏打开' },
  'archive.openFullTitle': { en: 'Open in a new tab', zh: '在新标签页全屏打开' },

  // ShipLog
  'ship.board': { en: 'Progress', zh: '项目进度' },
  'ship.decisions': { en: 'Decision log', zh: '决策溯源' },
  'ship.launch': { en: 'Launch', zh: '发布运营' },
  'ship.projects': { en: 'Projects', zh: '项目' },
  'ship.nudge': { en: 'AI PM nudge · next deadline {date}', zh: 'AI 项目经理催更 · 最近 DDL {date}' },
  'ship.tbd': { en: 'TBD', zh: '待定' },
  'ship.priority': { en: 'Push "{title}" first ({p}%)', zh: '优先推进「{title}」（{p}%）' },
  'ship.next': { en: 'Next: ', zh: '下一步：' },
  'ship.advanceStage': { en: 'Next stage', zh: '推进阶段' },
  'ship.in': { en: 'In: ', zh: '做：' },
  'ship.out': { en: 'Out: ', zh: '不做：' },
  'ship.ddl': { en: 'Due {date} · {n} decisions', zh: 'DDL {date} · {n} 条决策' },
  'ship.advance': { en: 'Advance →', zh: '推进 →' },
  'ship.search': { en: 'Search scope cuts and pivots by project or keyword...', zh: '按项目名或关键词搜索方案调整与砍需求记录...' },
  'ship.addDecision': { en: 'Log a decision', zh: '记录决策' },
  'ship.addFor': { en: 'New decision for "{title}"', zh: '为「{title}」追加决策记录' },
  'ship.f.title': { en: 'One-line decision *', zh: '一句话决策标题 *' },
  'ship.f.context': { en: 'Context (optional)', zh: '讨论背景（可选）' },
  'ship.f.decision': { en: 'What was decided *', zh: '最终拍板方案 *' },
  'ship.cancel': { en: 'Cancel', zh: '取消' },
  'ship.save': { en: 'Save to Supabase', zh: '存入 Supabase' },
  'ship.unlinked': { en: 'Unlinked', zh: '未关联' },
  'ship.decided': { en: 'Decision: ', zh: '决策：' },
  'ship.rejected': { en: 'Rejected: ', zh: '放弃：' },
  'ship.launchTitle': { en: '{title} · Launch desk', zh: '{title} · 发布与运营台' },
  'ship.launchHint': { en: 'Switch projects on the left to see their X / Xiaohongshu drafts', zh: '左侧切换项目即可查看对应 X / 小红书发布草稿' },
  'ship.xDraft': { en: '𝕏 (Twitter) draft', zh: '𝕏 (Twitter) 英文发布草稿' },
  'ship.xhsDraft': { en: 'Xiaohongshu post draft', zh: '小红书图文笔记草稿' },
  'ship.copy': { en: 'Copy', zh: '复制' },
  'ship.copied': { en: 'Copied', zh: '已复制' },
  'ship.noDraft': { en: 'No launch drafts for "{title}" yet. They get generated once it is polished.', zh: '「{title}」尚未生成运营草稿，完成打磨后让 AI 项目经理一键生成。' },
} as const satisfies Record<string, { en: string; zh: string }>;

export type StringKey = keyof typeof STRINGS;

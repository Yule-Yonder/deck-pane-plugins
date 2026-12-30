// 模型决定导航和运动方式，场景单独决定材质。推荐搭配仅供手动选用。
const navigation={
 dice:{name:'立体骰子',short:'骰子',pair:'amber',hint:'轻点选面　·　快速甩动　·　滚轮翻面',
  icon:'M12 2 22 7.5v10L12 23 2 17.5v-10zM2 7.5L12 13l10-5.5M12 13v10M12 7v.4M7 14v.4M17 14v.4'},
 scroll:{name:'时空卷轴',short:'卷轴',pair:'alpine',hint:'轻点印记　·　上下展卷',axis:'y',
  icon:'M5 6h14v12H5zM4 2h16a2 2 0 0 1 0 4H4a2 2 0 0 1 0-4M4 18h16a2 2 0 0 1 0 4H4a2 2 0 0 1 0-4M8 10h8M8 14h5'},
 wheel:{name:'梦幻摩天轮',short:'摩天轮',pair:'candy',hint:'轻点座舱　·　沿轮缘旋转',axis:'arc',
  icon:'M21 11a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 2v9m-9 0h18M6 4l12 14M6 18 18 4M7 22l5-11 5 11'},
 race:{name:'极速赛道',short:'赛道',pair:'neon',hint:'轻点站点　·　沿赛道滑动',axis:'arc',
  icon:'M4 22V3m0 1c6-5 10 5 17 0v11c-7 5-11-5-17 0m0-6c6-5 10 5 17 0M10 4v10m5-8v10'},
 shelf:{name:'魔法书架',short:'书架',pair:'amber',hint:'轻点书脊　·　左右选书',axis:'x',
  icon:'M2 21h20M3 18V4h5v14zm5 0V2h5v16zm6-13 4-1 4 13-4 1zM4 8h3m2 6h3'},
 galaxy:{name:'星系轨道',short:'星系',pair:'iris',hint:'轻点行星　·　拖动星轨',axis:'arc',
  icon:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M5 11C-9 26 34 4 19 8M4 4h.1M20 20h.1'},
 cards:{name:'悬浮卡牌',short:'卡牌',pair:'rose',hint:'轻点卡面　·　横向洗牌',axis:'x',
  icon:'M7 3h10v17H7zM4 6l-3 1 3 12M20 6l3 1-3 12M12 8l2.5 3.5L12 15l-2.5-3.5z'},
 tree:{name:'生命之树',short:'生命树',pair:'jade',hint:'轻点枝叶　·　左右寻枝',axis:'x',
  icon:'M12 22v-9m0 4-5-5m5 3 5-6M8 16a5 5 0 0 1-3-9 7.2 7.2 0 0 1 14 0 5 5 0 0 1-3 9M8 22h8'}
};
const safeModel=value=>typeof value==='string'&&Object.hasOwn(navigation,value)?value:'dice';
const wrapIndex=(value,n)=>((value%n)+n)%n;
const relativeIndex=(i,pos,n)=>wrapIndex(i-pos+n/2,n)-n/2;

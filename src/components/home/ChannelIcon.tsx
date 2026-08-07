import Svg, { Circle, Line, Path, Rect } from "react-native-svg";

/**
 * 频道图标（react-native-svg 纯矢量，规避 Android 模拟器 emoji/字体图标渲染异常）
 * 5 个频道：深夜(月)/日系(日)/学习(咖啡)/雨天(雨云)/私人FM(收音机)
 */
export function ChannelIcon({
  channelId,
  color,
  size = 26,
}: {
  channelId: string;
  color: string;
  size?: number;
}) {
  switch (channelId) {
    case "ch-night":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          {/* 月牙：大圆 + 偏移覆盖圆 */}
          <Circle cx={15} cy={12} r={8.5} fill={color} />
          <Circle cx={19.5} cy={9} r={8.5} fill="#0B1020" />
        </Svg>
      );
    case "ch-jp":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={5.5} fill={color} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <Line
              key={deg}
              x1={12 + 7.5 * Math.cos((deg * Math.PI) / 180)}
              y1={12 + 7.5 * Math.sin((deg * Math.PI) / 180)}
              x2={12 + 10.5 * Math.cos((deg * Math.PI) / 180)}
              y2={12 + 10.5 * Math.sin((deg * Math.PI) / 180)}
              stroke={color}
              strokeWidth={1.6}
              strokeLinecap="round"
            />
          ))}
        </Svg>
      );
    case "ch-study":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          {/* 杯身 */}
          <Rect x={4} y={7} width={14} height={10} rx={2} fill={color} />
          {/* 手柄 */}
          <Path
            d="M18 9h1.5a2.2 2.2 0 0 1 0 4.4H18"
            stroke={color}
            strokeWidth={1.8}
            fill="none"
            strokeLinecap="round"
          />
          {/* 蒸汽 */}
          <Line x1={8} y1={5} x2={8} y2={2.5} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
          <Line x1={12} y1={5} x2={12} y2={2} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
        </Svg>
      );
    case "ch-rain":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          {/* 云 */}
          <Path
            d="M6 15a4 4 0 0 1 .6-7.95 5.5 5.5 0 0 1 10.7 1.3A3.5 3.5 0 0 1 17 15Z"
            fill={color}
          />
          {/* 雨滴 */}
          <Line x1={8.5} y1={17.5} x2={7} y2={20.5} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
          <Line x1={13} y1={18} x2={11.5} y2={21} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
          <Line x1={17} y1={17.5} x2={15.5} y2={20.5} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
        </Svg>
      );
    case "ch-fm":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          {/* 天线 */}
          <Line x1={12} y1={4} x2={12} y2={7} stroke={color} strokeWidth={1.8} strokeLinecap="round" />
          <Circle cx={12} cy={2.8} r={1.6} fill={color} />
          {/* 机身 */}
          <Rect x={3.5} y={8} width={17} height={12} rx={2.5} fill={color} />
          {/* 喇叭网纹 */}
          <Rect x={6} y={11} width={6.5} height={5} rx={1} fill="#0B1020" opacity={0.55} />
          {/* 旋钮 */}
          <Circle cx={17} cy={13.5} r={1.8} fill="#0B1020" opacity={0.55} />
          <Circle cx={17} cy={17.5} r={1.8} fill="#0B1020" opacity={0.55} />
        </Svg>
      );
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={8} fill={color} />
        </Svg>
      );
  }
}

/**
 * TTS store 单测（D3）：mock expo-audio（假播放器）+ expo-file-system/legacy（内存）
 * + @/stores/player（音量降混断言）+ global.fetch + FileReader（RN 环境替代）。
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
/** 假播放器实例收集（mock 前缀方可被 jest.mock 工厂引用） */
const mockPlayerInstances: any[] = [];

jest.mock("expo-audio", () => ({
  createAudioPlayer: (uri: any) => {
    const p: any = {
      uri,
      released: false,
      playing: false,
      statusCb: null,
      addListener(_evt: any, cb: any) {
        p.statusCb = cb;
      },
      removeListener() {
        p.statusCb = null;
      },
      play() {
        p.playing = true;
      },
      release() {
        p.released = true;
        p.playing = false;
      },
      /** 测试辅助：模拟播放自然结束（v57 AudioStatus.didJustFinish） */
      finishNow() {
        p.statusCb?.({ didJustFinish: true });
      },
    };
    mockPlayerInstances.push(p);
    return p;
  },
}));

jest.mock("expo-file-system/legacy", () => ({
  cacheDirectory: "file:///cache/",
  EncodingType: { Base64: "base64" },
  writeAsStringAsync: jest.fn(async () => undefined),
  deleteAsync: jest.fn(async () => undefined),
}));

const mockSetVolume = jest.fn();
jest.mock("@/stores/player", () => ({
  usePlayerStore: {
    getState: () => ({ volume: 0.8, setVolume: mockSetVolume }),
  },
}));

/** RN 环境无标准 FileReader；用 dataURL 假实现替代（blob 携带 __b64 测试标记） */
class FakeFileReader {
  result: unknown = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readAsDataURL(blob: unknown) {
    const b64 = (blob as { __b64?: string }).__b64 ?? "QUJD";
    Promise.resolve().then(() => {
      this.result = `data:audio/wav;base64,${b64}`;
      this.onload?.();
    });
  }
}
(globalThis as Record<string, unknown>).FileReader = FakeFileReader;

type FakePlayer = { playing: boolean; released: boolean; finishNow: () => void };

const fs = jest.requireMock("expo-file-system/legacy") as {
  writeAsStringAsync: jest.Mock;
  deleteAsync: jest.Mock;
};
const tts = require("@/stores/tts") as {
  useTtsStore: {
    getState: () => {
      available: boolean | null;
      loadingKey: string | null;
      playingKey: string | null;
      errorKey: string | null;
      errorText: string | null;
      probe: () => Promise<void>;
      speak: (key: string, text: string, roleId: string) => Promise<void>;
      stop: () => void;
      clearCache: () => void;
      cacheCount: () => number;
    };
    setState: (partial: Record<string, unknown>) => void;
  };
};

const mockRes = (status: number, body?: unknown) => ({
  status,
  ok: status >= 200 && status < 300,
  blob: async () => body ?? { __b64: "QUJD" },
  json: async () => body ?? null,
});

const lastPlayer = () =>
  mockPlayerInstances[mockPlayerInstances.length - 1] as FakePlayer;

let fetchSpy: jest.SpyInstance;
/** 累计成功合成次数（跨用例；每次成功合成恰新增 1 条唯一缓存，LRU 断言基准） */
let mockTotalWrites = 0;

beforeEach(() => {
  mockTotalWrites += fs.writeAsStringAsync.mock.calls.length;
  tts.useTtsStore.getState().stop();
  tts.useTtsStore.setState({ available: null, errorKey: null, errorText: null });
  mockPlayerInstances.length = 0;
  fs.writeAsStringAsync.mockClear();
  fs.deleteAsync.mockClear();
  mockSetVolume.mockClear();
  fetchSpy = jest.spyOn(globalThis, "fetch");
});

afterEach(() => {
  tts.useTtsStore.getState().stop();
  fetchSpy.mockRestore();
});

describe("speak 成功路径", () => {
  it("fetch 合成 + 写缓存文件 + 播放 + 音乐降混", async () => {
    fetchSpy.mockResolvedValue(mockRes(200) as unknown as Response);
    await tts.useTtsStore.getState().speak("m1", "你好世界", "sio");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, { body: string }];
    expect(url).toContain("/api/chat/tts");
    expect(JSON.parse(init.body)).toEqual({ roleId: "sio", text: "你好世界" });
    expect(fs.writeAsStringAsync).toHaveBeenCalledTimes(1);
    expect(String(fs.writeAsStringAsync.mock.calls[0][0])).toMatch(/^file:\/\/\/cache\/tts-\d+\.wav$/);
    expect(lastPlayer().playing).toBe(true);
    expect(tts.useTtsStore.getState().playingKey).toBe("m1");
    expect(tts.useTtsStore.getState().available).toBe(true);
    // 音乐降混至 0.25
    expect(mockSetVolume).toHaveBeenCalledWith(0.25);
  });

  it("同一内容二次朗读命中缓存，不重复调用 MiMo", async () => {
    fetchSpy.mockResolvedValue(mockRes(200) as unknown as Response);
    await tts.useTtsStore.getState().speak("m1", "缓存测试句", "sio");
    await tts.useTtsStore.getState().speak("m2", "缓存测试句", "sio");
    expect(fetchSpy).toHaveBeenCalledTimes(1); // 内容缓存命中
    expect(fs.writeAsStringAsync).toHaveBeenCalledTimes(1);
    expect(tts.useTtsStore.getState().playingKey).toBe("m2");
  });

  it("同一 key 再次点击 = 停止并恢复音量", async () => {
    fetchSpy.mockResolvedValue(mockRes(200) as unknown as Response);
    await tts.useTtsStore.getState().speak("m1", "停止测试句", "sio");
    expect(tts.useTtsStore.getState().playingKey).toBe("m1");
    await tts.useTtsStore.getState().speak("m1", "停止测试句", "sio");
    expect(tts.useTtsStore.getState().playingKey).toBeNull();
    expect(mockSetVolume).toHaveBeenLastCalledWith(0.8); // 恢复原音量
  });

  it("speak B 自动停止 A（单实例互斥）", async () => {
    fetchSpy.mockResolvedValue(mockRes(200) as unknown as Response);
    await tts.useTtsStore.getState().speak("m1", "互斥第一句", "sio");
    const a = lastPlayer();
    await tts.useTtsStore.getState().speak("m2", "互斥第二句", "sio");
    expect(a.released).toBe(true); // 前一条播放器被释放
    expect(tts.useTtsStore.getState().playingKey).toBe("m2");
  });

  it("播放自然结束 → 状态复位并恢复音量", async () => {
    fetchSpy.mockResolvedValue(mockRes(200) as unknown as Response);
    await tts.useTtsStore.getState().speak("m1", "结束测试句", "sio");
    lastPlayer().finishNow();
    expect(tts.useTtsStore.getState().playingKey).toBeNull();
    expect(mockSetVolume).toHaveBeenLastCalledWith(0.8);
  });
});

describe("降级与错误", () => {
  it("503 no-key → available=false + 错误 3s 自动恢复字段", async () => {
    fetchSpy.mockResolvedValue(mockRes(503, { error: "no-key" }) as unknown as Response);
    await tts.useTtsStore.getState().speak("m1", "降级测试句", "sio");
    expect(tts.useTtsStore.getState().available).toBe(false);
    expect(tts.useTtsStore.getState().errorKey).toBe("m1");
    expect(tts.useTtsStore.getState().loadingKey).toBeNull();
    expect(tts.useTtsStore.getState().playingKey).toBeNull();
  });

  it("网络异常 → 静默降级（不崩不播）", async () => {
    fetchSpy.mockRejectedValue(new TypeError("Network request failed"));
    await tts.useTtsStore.getState().speak("m1", "断网测试句", "sio");
    expect(tts.useTtsStore.getState().available).toBe(false);
    expect(tts.useTtsStore.getState().playingKey).toBeNull();
    expect(mockPlayerInstances).toHaveLength(0);
  });

  it("400（文本问题）→ 错误态且不降级 available", async () => {
    fetchSpy.mockResolvedValue(mockRes(400, { error: "too-long" }) as unknown as Response);
    await tts.useTtsStore.getState().speak("m1", "坏文本句", "sio");
    expect(tts.useTtsStore.getState().errorKey).toBe("m1");
    expect(tts.useTtsStore.getState().available).toBeNull(); // 未置 false
  });

  it("超 MAX_TTS_TEXT 与清洗后空文本直接拒绝", async () => {
    fetchSpy.mockResolvedValue(mockRes(200) as unknown as Response);
    await tts.useTtsStore.getState().speak("m1", "字".repeat(501), "sio");
    await tts.useTtsStore.getState().speak("m2", "[sticker: sio-01]", "sio");
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("stop / probe / LRU", () => {
  it("stop 中止播放并复位全部状态", async () => {
    fetchSpy.mockResolvedValue(mockRes(200) as unknown as Response);
    await tts.useTtsStore.getState().speak("m1", "复位测试句", "sio");
    tts.useTtsStore.getState().stop();
    expect(tts.useTtsStore.getState().playingKey).toBeNull();
    expect(tts.useTtsStore.getState().loadingKey).toBeNull();
    expect(mockSetVolume).toHaveBeenLastCalledWith(0.8);
  });

  it("probe：200 → available=true；异常 → false", async () => {
    fetchSpy.mockResolvedValue(mockRes(200, { ok: true }) as unknown as Response);
    await tts.useTtsStore.getState().probe();
    expect(tts.useTtsStore.getState().available).toBe(true);
    fetchSpy.mockRejectedValue(new TypeError("net down"));
    await tts.useTtsStore.getState().probe();
    expect(tts.useTtsStore.getState().available).toBe(false);
  });

  it("LRU 淘汰：超过 50 条缓存后删最旧文件", async () => {
    fetchSpy.mockResolvedValue(mockRes(200) as unknown as Response);
    // 缓存跨用例残留（模块级 Map）：以累计成功合成数为基准做增量断言
    for (let i = 0; i < 51; i++) {
      await tts.useTtsStore.getState().speak(`k${i}`, `内容${i}`, "sio");
    }
    expect(fetchSpy).toHaveBeenCalledTimes(51);
    expect(fs.writeAsStringAsync).toHaveBeenCalledTimes(51);
    // 淘汰数 = 累计条目 - 上限（此前条目均唯一）
    expect(fs.deleteAsync).toHaveBeenCalledTimes(mockTotalWrites + 51 - 50);
  });

  it("clearCache：逐条删文件并清空（设置页数据管理）", async () => {
    fetchSpy.mockResolvedValue(mockRes(200) as unknown as Response);
    await tts.useTtsStore.getState().speak("c1", "缓存清空测试一", "sio");
    await tts.useTtsStore.getState().speak("c2", "缓存清空测试二", "sio");
    const count = tts.useTtsStore.getState().cacheCount();
    expect(count).toBeGreaterThanOrEqual(2);

    const deletedBefore = fs.deleteAsync.mock.calls.length;
    tts.useTtsStore.getState().clearCache();
    expect(fs.deleteAsync).toHaveBeenCalledTimes(deletedBefore + count);
    expect(tts.useTtsStore.getState().cacheCount()).toBe(0);

    // 清空后同一内容重新合成（缓存未命中）
    const callsBefore = fetchSpy.mock.calls.length;
    await tts.useTtsStore.getState().speak("c3", "缓存清空测试一", "sio");
    expect(fetchSpy).toHaveBeenCalledTimes(callsBefore + 1);
  });
});

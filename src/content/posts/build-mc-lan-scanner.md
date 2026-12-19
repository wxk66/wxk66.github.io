---
title: 写一个 Minecraft 局域网扫描器，我学到了什么
description: 从抓包分析 Minecraft 的局域网发现协议开始，用 Python 写出 mc-lan-scanner 的全过程，以及踩过的 UDP 广播坑。
date: 2026-03-14
tags: [Python, 项目复盘, 网络]
---

## 起因

周末和同学联机 Minecraft，最烦的就是「开局五分钟，一半时间在问房间的 IP 是多少」。其实 Minecraft 自己会在局域网里广播房间的存在——多人游戏界面里那个「扫描局域网中的游戏」就是干这个的。但它经常扫不到，或者说不好用。

于是我想：干脆自己写一个扫描器，把整个局域网里的房间都列出来，带上版本和 MOTD。

## 第一步：搞清楚协议

写这类工具，最重要的是先搞清楚协议。我没有去翻文档，而是直接抓包：开着 Wireshark，启动一个局域网世界，然后看有什么包飞过去。

很快发现了规律——客户端会往 `224.0.2.60:4445` 这个多播地址发 UDP 包，内容长这样：

```text
[MOTD]my server[/MOTD][AD]43525[/AD]
```

- `[MOTD]...[/MOTD]` 是房间描述；
- `[AD]...[/AD]` 里是一个端口号，游戏真正监听 TCP 的端口。

拿到端口，再往 `localhost:端口` 发一个标准的握手包，就能拿到协议版本号。整个发现机制就这么简单。

## 第二步：用 Python 实现

核心代码其实很短。监听多播地址需要设置 socket 选项：

```python
import socket
import struct

def discover(timeout: float = 3.0) -> list[tuple[str, int, str]]:
    """监听多播地址，收集 (motd, port, 来源IP) 元组。"""
    sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM, socket.IPPROTO_UDP)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind(('', 4445))

    # 加入多播组 224.0.2.60
    mreq = struct.pack('4sl', socket.inet_aton('224.0.2.60'), socket.INADDR_ANY)
    sock.setsockopt(socket.IPPROTO_IP, socket.IP_ADD_MEMBERSHIP, mreq)
    sock.settimeout(timeout)

    rooms = {}
    while True:
        try:
            data, addr = sock.recvfrom(1024)
        except socket.timeout:
            break
        motd, port = parse_beacon(data.decode('utf-8', errors='replace'))
        if port:
            rooms[addr[0]] = (motd, port, addr[0])
    return list(rooms.values())
```

解析就是简单的字符串切片：

```python
def parse_beacon(text: str) -> tuple[str, int | None]:
    """从广播包里解析出 MOTD 和端口。"""
    motd = None
    port = None
    if '[MOTD]' in text and '[/MOTD]' in text:
        motd = text.split('[MOTD]')[1].split('[/MOTD]')[0]
    if '[AD]' in text and '[/AD]' in text:
        try:
            port = int(text.split('[AD]')[1].split('[/AD]')[0])
        except ValueError:
            pass
    return motd or '未知房间', port
```

## 踩过的坑

1. **Windows 防火墙**。第一次在同学电脑上运行，什么都扫不到。后来发现 Java 的网络访问被防火墙拦了，放行之后一切正常。写 README 的时候我把这条放在了最前面。
2. **编码问题**。MOTD 里的中文如果按 ASCII 解会直接炸，最后统一用 `utf-8` 加 `errors='replace'` 兜底。
3. **路由器隔离**。有些路由器默认开启 AP 隔离，广播根本过不去。这不是代码能解决的，只能在文档里说明。
4. **并发探测**。拿到端口后要逐个握手查版本，串行太慢。用 `concurrent.futures.ThreadPoolExecutor` 几行就搞定了，这算是我第一次真实地感受到并发的好处。

## 收获

这个项目代码不到两百行，但它让我完整地走了一遍「观察现象 → 抓包分析 → 实现验证 → 处理边界情况」的流程。比看十篇教程都管用。

最大的感受是：**协议没那么神秘，它只是两台电脑约定好的说话方式。** 你抓一次包，就等于偷听了一次它们的对话。

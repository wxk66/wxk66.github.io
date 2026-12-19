---
title: 学 Rust 一个月，借用检查器教会我的事
description: 一个从 Python / Go 过来的人学 Rust 的真实体验：所有权为什么反直觉、什么时候突然开窍，以及写 zcode-switch 时的踩坑记录。
date: 2026-06-20
tags: [Rust, 学习笔记]
---

## 为什么是 Rust

我一直用 Python 和 Go 写东西，舒服，但总觉得隔着一层。听说 Rust 「没有 GC 也能内存安全」，好奇心战胜了劝退帖，于是给自己定了个小项目练手：把平时用的多账号切换工具用 Rust 重写一遍（就是现在的 zcode-switch）。

事实证明，**用真实项目学语言，比刷教程快十倍**——因为你是带着问题去查的。

## 所有权的两周

前两周我基本在和借用检查器搏斗。最典型的是这段今天看来很好笑的代码：

```rust
fn main() {
    let names = vec![String::from("a"), String::from("b")];
    let first = &names[0];
    names.push(String::from("c")); // 编译错误！
    println!("{first}");
}
```

我的第一反应是：这有什么问题？`first` 又没被改。编译器慢悠悠地告诉我：`push` 可能触发扩容，`first` 这个引用会变成悬垂指针。**在 C 里，这是一个运行时才炸的 bug；在 Rust 里，它是一段编译不过的代码。**

我花了很久才真正接受这个设定：Rust 不是在「防止我写错」，而是在强迫我把数据的共享方式说清楚。想明白了这一点，报错突然就变少了。

## 几个顿悟时刻

1. **`String` 和 `&str` 的区别**。以前背「一个是 owned，一个是 borrowed」没什么感觉。直到我在函数签名里来回改了十遍才懂：`&str` 是切片，能指向字符串字面量也能指向 `String` 的一部分，所以参数尽量用 `&str`。
2. **`Result` 传染性**。一个函数返回 `Result`，调用它的函数就得处理错误，然后它也变成返回 `Result`……这不是坏事，这是在逼我认真对待每一条失败路径。`?` 运算符让这件事不啰嗦：

```rust
fn load_profiles(dir: &Path) -> Result<Vec<Profile>, AppError> {
    let entries = fs::read_dir(dir)?;
    let mut profiles = Vec::new();
    for entry in entries {
        let entry = entry?;
        profiles.push(parse_profile(&entry.path())?);
    }
    Ok(profiles)
}
```

3. **编译器是结对编程**。有次我想不通一个生命周期问题，把报错从头读到尾——发现 rustc 不仅指出错误，还给了三种改法，每种都标注了取舍。这种体验其他语言真给不了。

## 现在的感受

一个月下来，Rust 写小工具的效率已经不比 Go 差多少了。代价仍然是明显的：前期慢，被编译器拦下来的次数多。但换来的是我第一次觉得，**一个程序在编译通过的瞬间，大概率就是对的**。

接下来的计划是继续用 Rust 维护 zcode-switch，等再熟练一点，回头重读《The Rust Programming Language》的第 10 章和第 15 章——第一次读的时候完全是天书，现在应该能看懂了。

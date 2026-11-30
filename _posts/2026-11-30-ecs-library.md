---
layout: post
title: ECS Library
date: 2026-11-30
permalink: /ecs/
categories: [Programming, C++]
tags: [ecs, cpp, unreal-engine, game-dev]
image:
  path: /assets/images/diplomacy-is-not-an-option.png
  alt: Diplomacy Is Not an Option gameplay
---

While talking with a friend in the game industry, I asked what to learn next to build practical modern C++ skills for games. He suggested I implement an Entity Component System (ECS) as a standalone C++ library, something he had been meaning to explore himself, and walk him through the details afterward. I ended up building the library and wiring it into an Unreal Engine integration as well. In this post, I'll walk through what I learned along the way and the details of the implementation.
Source: [zibasPk/Entity-Component-System-UE5](https://github.com/zibasPk/Entity-Component-System-UE5)

## Where is this actually used?
I first heard about ECS's around Hytale's release in January. Looking further into it, I found that several games I already knew (notably Minecraft BE and Overwatch) use ECS architectures to scale cleanly across everything from high-end PCs to low-spec hardware. A great example I played recently is Diplomacy Is Not an Option, a real-time strategy city-builder built with DOTS, Unity's ECS stack. Watching it handle pathfinding and gameplay logic for thousands of simultaneous units without choking made the practical payoff of it's data-oriented design obvious.
![Screenshot of Diplomacy is not an option gameplay taken from its steam page](/assets/images/diplomacy-is-not-an-option.png)

## Why an ECS?

## What it looks like
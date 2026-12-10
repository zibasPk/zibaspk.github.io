---
layout: post
title: ECS Library
date: 2026-11-30
permalink: /ecs/
categories: [Programming, C++]
tags: [ecs, cpp, unreal-engine, game-dev]
image:
  path: /assets/images/ecs-banner.png
---

While talking with a friend in the game industry, I asked what to learn next to build practical modern C++ skills for games. He suggested I implement an Entity Component System (ECS) as a standalone C++ library, something he had been meaning to explore himself, and walk him through the details afterward. I ended up building the library and wiring it into an Unreal Engine integration as well. In this post, I'll walk through what I learned along the way and the details of the implementation.
Source: [zibasPk/Entity-Component-System-UE5](https://github.com/zibasPk/Entity-Component-System-UE5)

## Where is this actually used?
I first heard about ECS's around Hytale's release in January. Looking further into it, I found that several games I already knew (notably Minecraft BE and Overwatch) use ECS architectures to scale cleanly across everything from high-end PCs to low-spec hardware. A great example I played recently is [Diplomacy is Not an Option](https://store.steampowered.com/app/1272320/Diplomacy_is_Not_an_Option/), a real-time strategy city-builder built with DOTS, Unity's ECS stack. Watching it handle pathfinding and gameplay logic for thousands of simultaneous units without choking made the practical payoff of it's data-oriented design obvious.
![Gif of Diplomacy is not an option gameplay taken from its steam page](/assets/images/diplomacy-is-not-an-option.gif)

## Why an ECS?
We can identify three main reason to choose an ECS over a traditional OOP architecture
### 1. Composition over inheritance
In a classic OOP architecture, game objects get their behavior from a static inheritance tree: a class *is a* more specialized version of its parent. That works well until objects need to mix behaviors freely. Most OOP languages don't support multiple inheritance at all.

With single inheritance, every new combination of behaviors needs its own class somewhere in the tree, so the number of base classes explodes. Take a simple RTS with a few unit types:

- a **Wall** has health but doesn't move or attack
- a **Tower** has health and a ranged attack but doesn't move
- a **Swordsman** has health, moves, and has a melee attack
- an **Archer** has health, moves, and has a ranged attack

A first attempt at the hierarchy might look like this:

```cpp
class Unit { /* position, health */ };
class MovingUnit : public Unit { /* velocity, pathfinding */ };
class RangedUnit : public Unit { /* range, projectiles */ };

class Wall      : public Unit {};
class Tower     : public RangedUnit {};
class Swordsman : public MovingUnit {};
class Archer    : public ???; // moves AND shoots
```

`Archer` doesn't fit anywhere. You can either duplicate the ranged logic inside a new `MovingRangedUnit`, or push more behavior up into `Unit` until every wall carries pathfinding code it never uses. Each new behavior (flying, healing, carrying resources) multiplies the problem, and the tree ends up encoding every combination you've needed so far.

ECS avoids this by replacing the *is a* relationship with a *has a* relationship: an object is defined by the set of behaviors it has, not by where it sits in a hierarchy. To do that, it splits the world into two kinds of concepts: **Entities** and **Components**.

**Components** represent behaviors, but in our case they only hold data. Each one is a plain data structure whose attributes store a piece of state, such as a position, a health value, or an attack range. They contain no logic.

**Entities** are every distinguishable, uniquely identifiable element in the game: units, buildings, projectiles, and so on. An entity holds just one attribute, its unique key, and acts as a container that components get attached to.

With that split, the units above are just different sets of the same building blocks:


```cpp
Wall      -> Position, Health
Tower     -> Position, Health, RangedAttack
Swordsman -> Position, Health, Velocity, MeleeAttack
Archer    -> Position, Health, Velocity, RangedAttack
```

Adding a flying archer doesn't mean finding a new spot in a class tree. You attach a `Flying` component to an entity that already has the others.
Also, we could even add or remove components at runtime, letting entities adopt or lose behavior while they evolve.

### 2. Separation of concerns
So far our architecture is relatively useless, it can store data, but we don't have a place where to put our game logic that manipulates this data.
That's where the System comes in play the 'S' in ECS.

Systems represent specific subsystems of our program that operate on components and alter their state.
By splitting up the behavior logic into two parts, data (Components) and implementation (Systems), the ECS achieves a very strong separation of concerns. In the most basic setup, one system is assigned to each component type, but scenarios where a single system can manipulate components of different types are also possible (e.g. a Movement System that changes a Position Component based on it's Velocity Component).

![UML style diagram of an example ECS](/assets/images/ECS-systems-diagram.svg)


### 3.  Better Performance Through data locality 
Problems go deeper than code organization, consider how a typical game loop works:

```cpp
void gameLoop(std::vector<Entity*>& entities) {
    for (auto* entity : entities) {
        entity->update(deltaTime);
    }
}
```
What's happening in memory? Each `Entity*` points to a different location on the heap, so each iteration of the loop is essentially a random memory access.

![Diagram showing how entities are distributed across the heap](/assets/images/vector-heap-diagram.svg)

Every iteration involves:
- **Cache miss:** Follow the pointer to the object (and possibly more misses if its data spans several cache lines).
- **Branch misprediction:** Virtual dispatch through the vtable is an indirect call whose target is hard to predict when entity types are interleaved.

On top of that, update() usually touches only a few fields, yet every miss pulls in a whole 64-byte cache line, so most of the memory bandwidth is wasted.

Modern CPUs are incredibly fast at sequential access but terrible at random access. A cache miss to RAM costs roughly 100–300 CPU cycles. Since each step depends on the previous load, the CPU can't do much useful work in the meantime; it mostly sits waiting for the data.


#### How ECS fixes it
In my ECS instead of scattering each entity's state across the heap, components of the same type are packed together in contiguous arrays. The advantages of this are self evident in a simulation/game where multiple entities share the same behaviour.
A system walks only the arrays of components it needs: memory is read sequentially, the hardware prefetcher can stay ahead of the loop, and most of the bytes pulled into the cache are actually used. 

![Diagram showing how components are stored in memory](/assets/images/ecs-table-diagram.svg)

## My Implementation

## Unreal Engine 5 integration

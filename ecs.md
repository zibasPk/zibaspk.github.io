---
layout: page
title: ECS Library
permalink: /ecs/
---

A small **entity component system** written in plain C++20, built as a learning
project and structured as a reusable library. The end goal is to use it as a
plugin inside an **Unreal Engine 5** project, so the core stays engine-agnostic
(no UE headers) and a thin UE module will wrap it later.

Source: [zibasPk/Entity-Component-System-UE5](https://github.com/zibasPk/Entity-Component-System-UE5)

## What it looks like

Components are plain structs, systems derive from `ecs::ISystem`, and a
`Scheduler` runs the systems in order each frame:

```cpp
struct Position { float x = 0.f; float y = 0.f; };
struct Velocity { float x = 0.f; float y = 0.f; };

class MovementSystem : public ecs::ISystem {
public:
    void update(ecs::Registry& registry, float dt) override {
        registry.view<Position, Velocity>().each(
            [&](ecs::Entity, Position& p, Velocity& v) {
                p.x += v.x * dt;
                p.y += v.y * dt;
            });
    }
};

int main() {
    ecs::Registry registry;
    ecs::Scheduler scheduler;
    scheduler.add_system<MovementSystem>();

    auto e = registry.create_entity();
    registry.add_component<Position>(e, Position{0.f, 0.f});
    registry.add_component<Velocity>(e, Velocity{1.f, 0.f});

    scheduler.update(registry, 1.f / 60.f);
}
```

## How it works

- **Entities** are lightweight handles made of an index and a generation.
  Destroyed indices are recycled through a free list, and the generation
  counter makes stale handles detectable.
- **Storage** uses one sparse set per component type. Components live in
  a tightly packed dense array, removal is swap-and-pop, and lookup by entity
  is O(1).
- **Component IDs** come from a compile-time FNV-1a hash of the type name, so
  no RTTI is needed (Unreal builds usually turn RTTI off).
- **Views** iterate the smallest pool among the requested types and check
  the others for membership. They iterate in reverse, so removing or
  destroying the current entity mid-iteration is safe.
- **Systems** are run by a `Scheduler` in insertion order, each receiving the
  registry and the frame's delta time.

The library builds as a CMake static target with strict warnings and is
covered by GoogleTest suites for every core piece.

## Status and roadmap

The core (entities, storage, registry, views, scheduler) is working and tested.
Next up:

- A **command buffer** for deferred structural changes, which removes most of
  the restrictions on what you can do inside a view
- Exclusion filters, `const` views and `Registry::clear()`
- Runtime capacity and an exception/assert policy that suits Unreal
- The **UE5 plugin**: a world subsystem owning the registry and scheduler,
  Blueprint-friendly entity handles, actor ↔ entity sync, and Unreal Insights
  profiling per system

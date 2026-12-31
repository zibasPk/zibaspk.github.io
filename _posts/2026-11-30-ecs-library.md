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

<div style="width: 70%; margin: 1rem auto;">
  <img src="../assets/images/diplomacy-is-not-an-option.gif" alt="Gif of Diplomacy is not an option gameplay taken from its steam page" style="display: block; width: 100%; height: auto;">
</div>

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

<div style="width: 70%; margin: 1rem auto;">
  <img src="../assets/images/ECS-systems-diagram.svg" alt="UML style diagram of an example ECS" style="display: block; width: 100%; height: auto;">
</div>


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

<div style="width: 100%; margin: 1rem auto;">
  <img src="../assets/images/vector-heap-diagram.svg" alt="Diagram showing how entities are distributed across the heap" style="display: block; width: 100%; height: auto;">
</div>

Every iteration involves:
- **Cache miss:** Follow the pointer to the object (and possibly more misses if its data spans several cache lines).
- **Branch misprediction:** Virtual dispatch through the vtable is an indirect call whose target is hard to predict when entity types are interleaved.

On top of that, `update()` usually touches only a few fields, yet every miss pulls in a whole 64-byte cache line, so most of the memory bandwidth is wasted.

Modern CPUs are incredibly fast at sequential access but terrible at random access. A cache miss to RAM costs roughly 100–300 CPU cycles. Since each step depends on the previous load, the CPU can't do much useful work in the meantime; it mostly sits waiting for the data.


#### How ECS fixes it
In my ECS instead of scattering each entity's state across the heap, components of the same type are packed together in contiguous arrays. The advantages of this are self evident in a simulation/game where multiple entities share the same behaviour.
A system walks only the arrays of components it needs: memory is read sequentially, the hardware prefetcher can stay ahead of the loop, and most of the bytes pulled into the cache are actually used. 

<div style="width: 90%; margin: 1rem auto;">
  <img src="../assets/images/ecs-table-diagram.svg" alt="Diagram showing how components are stored in memory" style="display: block; width: 100%; height: auto;">
</div>

## My Implementation
My code is heavily inspired by [EnTT](https://github.com/skypjack/entt), the sparse-set ECS library used in Minecraft. Its overall design shaped mine, but this version is much more bare-bones: I left out many of EnTT's memory optimizations and features to keep the code simple and the core concepts easy to follow.

### Entities and their lifecycle
As mentioned earlier, an entity can be just a unique key. However, I wanted to be able to destroy entities and reuse their indices, so I added a generation to the handle. That way an old handle that still points to a reused index can be told apart from the entity that lives there now.
```c++
struct Entity {
    EntityIndex index;
    Generation generation;
};
```
Here both `EntityIndex` and `Generation` are unsigned integers.
I also overloaded the `==` operator and added an `is_valid()` function to the struct:
```c++
bool operator==(const Entity& other) const noexcept {
    return index == other.index && generation == other.generation;
}

bool is_valid() const noexcept {
    return index != kInvalidIndex && generation != kInvalidGeneration;
}
```

To keep track of which entities are alive and which indices can be reused, I implemented an `EntityManager`, which acts as the **single source of truth** for the whole library.
```c++
class EntityManager {
    std::vector<RecordSlot> entity_records_;
    std::stack<EntityIndex> free_indices_;
};
```
Each `RecordSlot` is a small struct holding the slot's current `generation` and an `is_alive` flag. When an entity is destroyed, its slot is marked as dead and its index is pushed onto `free_indices_`. The next time an entity is created, the manager reuses an index from that stack if one is available, bumping the slot's generation so any old handles to that index become invalid. Only if the stack is empty does it append a brand-new slot. Checking whether a handle is still alive is then just a lookup: the slot must be alive and its generation must match the handle's.

### Component Pool

Now that entities have an identity, we need somewhere to store their components. I use one `ComponentPool<T>` for each component type: all positions live in one pool, all velocities in another, and so on. The important part is keeping the components packed together while still being able to find the one belonging to a particular entity.

The storage inside a pool looks something like this:

```c++
template <typename T>
class ComponentPool : public IComponentPool {
private:
    SparseSet entity_set_;
    std::vector<T> components_;
};
```

`components_` holds the actual data, while `entity_set_` keeps track of which entity owns each entry. The two must always agree: the entity at position `i` in the set owns the component at position `i` in the vector.

#### Finding components with a sparse set

We could use a map from entity handles to components, but I wanted iteration to walk a contiguous vector. The structure that makes both direct lookup and packed storage possible is a **sparse set**.

My `SparseSet` contains two vectors:

```c++
std::vector<std::uint32_t> sparse_;
std::vector<Entity> dense_;
```

`dense_` stores only the entities currently in the pool, with no gaps. `sparse_` is indexed by the entity's index and tells us where to look in `dense_`. 
<!-- An unused entry contains `kInvalidSparseEntry`. -->

For example, a Speed component pool could contain:

| Dense index | Entity in `dense_` | Sparse entries| Speed in `components_` | 
| --- | --- | --- | --- |
| 0 | `{2, 1}` | `sparse_[2] = 0` |`{10.f, 0.f}` | 
| 1 | `{5, 1}` | `sparse_[5] = 1` |`{20.f, 0.f}` | 
| 2 | `{9, 1}` | `sparse_[9] = 2` |`{30.f, 0.f}` | 

To retrieve the position of an entity, we follow `sparse_[entity.index]` to the corresponding dense index, check that `dense_[sparse_[entity.index]]` matches the full handle, and return the corresponding component.

This gives constant-time lookup without leaving holes in the component array. In my base version, every sparse vector is allocated with `kMaxEntities` entries. It's simple, but each registered component type pays that memory cost even if only a few entities use it.

#### Removing components without leaving gaps

Inserting is straightforward: append the entity to `dense_`, record its position in `sparse_`, and construct the component at the end of `components_`. Removing an entry from the middle needs a little more care.

Calling `std::vector::erase()` would shift every later component, turning a single removal into a linear operation. Instead, I use **swap-and-pop**: move the last entry into the hole, then remove the last slot.

<div style="width: 70%; margin: 1rem auto;">
  <img src="../assets/images/swap-and-pop.png" alt="Diagram showing how component pool swap and pop" style="display: block; width: 100%; height: auto;">
</div>

Then `SparseSet::erase()` performs the matching move on the entity array and repairs the sparse mapping. The tradeoff is that component order isn't stable, and neither are pointers to components: a removal can move another entity's data, while an insertion can reallocate the vector. I keep entity handles around and look their components up again when needed.

### The Registry

The `EntityManager` knows which entities are alive, and the pools know which components they own. I put a `Registry` in front of both so application code has one place to create entities, attach data, and retrieve it.

Internally, it owns the manager and a collection of pools:

```c++
struct PoolRecord {
    ComponentTypeId type_id;
    std::unique_ptr<IComponentPool> pool;
};

EntityManager manager_;
std::vector<PoolRecord> component_pools_;
```

#### Identifying component types

To find a pool, the registry needs an identifier for its component type. I derive a `ComponentTypeId` by hashing the type's name with FNV-1a, a small non-cryptographic hash function. The functions involved are `constexpr`, so the ID can be computed at compile time. The name comes from the compiler's function-signature macro, with the surrounding signature text stripped away. `const` and reference qualifiers are removed before generating the name, so they don't produce different IDs for the same underlying type.

This avoids relying on RTTI, but it comes with limits. The name format depends on the compiler, so these IDs can't be serialized. Hash collisions although extremly unlikely aren't resolved by this implementation either.

The registry stores the ID alongside each pool and uses a linear search to find it. With a limit of 64 registered component types, I kept this part simple for now.

Using the registry looks something like this:

```c++
struct Position { float x = 0.f; float y = 0.f; };
struct Velocity { float x = 0.f; float y = 0.f; };

ecs::Registry registry;
const ecs::Entity unit = registry.create_entity();

registry.add_component<Position>(unit, Position{0.f, 0.f});
registry.add_component<Velocity>(unit, Velocity{1.f, 0.f});
```

### Views: finding entities with the right components

A movement system needs positions and velocities belonging to the same entities. It can't simply walk both vectors at matching indices: components can be added in different orders, and removing one can change that pool's ordering independently of the others.

I implemented `View<Ts...>` to handle this intersection. It holds a tuple of pointers to the requested pools and exposes an `each()` function:

```c++
const float delta_seconds = 1.f / 60.f;

registry.view<Position, Velocity>().each(
    [delta_seconds](ecs::Entity, Position& position, const Velocity& velocity) {
        position.x += velocity.x * delta_seconds;
        position.y += velocity.y * delta_seconds;
    });
```

The callback receives the entity handle followed by references to its components, in the order listed in the view. Writing through `position` changes the data stored in the pool directly.

To avoid checking every entity in the world, the view picks the smallest of its requested pools as the starting point. If 1,000 entities have a position but only 30 have a velocity, a movement view needs to consider at most those 30 entities. For each candidate, it checks membership in all the pools before fetching the matching components.

#### Changing the structure during iteration

Removing components while iterating was one of the details that needed extra attention. With a forward loop, swap-and-pop can move an unvisited entity into the current slot, and incrementing the index would skip it.

My view iterates backwards instead. When the current entity is removed, an entry moved down from the end has already been considered. This allows a system to remove a requested component from the current entity, or destroy the current entity, without skipping the remaining candidates.

There are still some drawbacks and rules to follow:
- Adding a component of a requested type, removing one from another entity, or destroying another entity must wait until after `each()` finishes. Those operations can invalidate references or disturb the traversal.

A command buffer that queues structural changes for later would solve this.

Views also capture the pool pointers that exist when they're created. If a requested type hasn't been registered yet, that view stays empty even if the pool is created afterward. Views need to be created just before using them, usually inside the system's update function.

### Systems and scheduling

At this point the storage and queries are in place, so systems can focus on the game logic. Each system implements `ISystem`, whose update contract is:

```c++
virtual void update(Registry& registry, float delta_seconds) = 0;
```

The registry gives it access to the world, and `delta_seconds` tells it how much simulation time to advance. Moving the earlier callback into a system gives us:

```c++
class MovementSystem : public ecs::ISystem {
public:
    void update(ecs::Registry& registry, float delta_seconds) override {
        registry.view<Position, Velocity>().each(
            [delta_seconds](ecs::Entity, Position& position, const Velocity& velocity) {
                position.x += velocity.x * delta_seconds;
                position.y += velocity.y * delta_seconds;
            });
    }
};
```

I implemented a `Scheduler` to own the systems and call their updates. `add_system<T>()` constructs a system using forwarded arguments, stores it in a `std::unique_ptr<ISystem>`, and returns a reference to it. A `std::derived_from<T, ISystem>` constraint ensures only system types can be added.

The update loop itself is deliberately small:

```c++
void Scheduler::update(Registry& registry, float delta_seconds) {
    for (std::size_t i = 0; i < systems_.size(); ++i) {
        systems_[i]->update(registry, delta_seconds);
    }
}
```

Systems run sequentially in the order they were added. If movement runs before a system that prints positions, the printed values include that frame's movement. Changes are visible to later systems immediately; there's no automatic dependency analysis or parallel execution.

Using the registry and components from above, a small simulation loop becomes:

```c++
ecs::Scheduler scheduler;
scheduler.add_system<MovementSystem>();

constexpr float kDeltaSeconds = 1.f / 60.f;
for (int frame = 0; frame < 60; ++frame) {
    scheduler.update(registry, kDeltaSeconds);
}
```

At a velocity of one unit per second, those 60 updates advance the position by roughly one unit. This example supplies a fixed timestep directly; the scheduler simply forwards whatever time value the application gives it.

### Checking the pieces together

The project builds as a C++20 static library with CMake, with separate targets for the example and GoogleTest tests. The tests cover the bookkeeping that would be easy to get wrong: rejecting stale generations, repairing sparse mappings after removals, keeping components attached to the right entities, and cleaning every pool when an entity is destroyed. There are also tests using move-only and heap-allocating components, so the removal logic isn't only exercised with simple floats.

For views, the tests check intersections and pools populated in different orders. For the scheduler, they check execution order, delta-time forwarding, and whether later systems see changes made earlier in the same update.

There's still room to improve the library. Besides deferred structural changes, I'd like to add views over a const registry and make entity capacity configurable. I also haven't added benchmarks yet, so the performance discussion above explains the motivation for the design rather than measured results from this implementation.

## Unreal Engine 5 integration

I packaged the library as a plugin to test and benchmark it in Unreal Engine 5. The `ECSRuntime` module keeps Unreal-specific code separate from the ECS core.

<div style="width: 100%; margin: 1rem auto;">
  <img src="../assets/images/uplugin-architecture.svg" alt="The game project depends on ECSRuntime, which depends on the ECS core." style="display: block; width: 100%; height: auto;">
</div>

Dependencies flow from left to right. The core knows nothing about actors, worlds, rendering, or garbage collection, so it could also work in other versions of Unreal or in another engine.

I can build the same C++ core with CMake as a standalone library or with UnrealBuildTool as part of the plugin.

To use the plugin in a new Unreal project, I add the ECS repository as a Git submodule under `Plugins/ECS`.

```text
MyGame/
├── Content/
├── Source/
├── Plugins/
│   └── ECS/          ← Git submodule
│       ├── ECS.uplugin
│       └── Source/
└── MyGame.uproject
``` 
### engine agnostic config
haofhj


### The implementation
To be easy to use as an ureal integration i have to structure my repo like this:
```text
ECS
├── ECS.uplugin
├── Source/
│   ├── ECS/
│   │   ├── ECS.Build.cs
│   │   ├── Public/ecs/
│   │   └── Private/
│   └── ECSRuntime/
│       ├── ECSRuntime.Build.cs
│       ├── Public/
│       └── Private/
│           └── ECSRuntimeModule.cpp
├── examples/
├── tests/
└── CMakeLists.txt
```
  


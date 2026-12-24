// Core tests for people, custom roles and overrides (stage 14). Run: node sim/access_test.mjs
import FG from "../fg-core.js"; import assert from "node:assert/strict";
const now = Date.now(), A = () => { const c = FG.accessDefault(); FG.applyAccess(c); return c; };
let c = A(); assert.equal(c.users.length, 4); assert.ok(FG.can("admin", "users") && !FG.can("fundraiser", "users") && !FG.can("coordinator", "users") && !FG.can("viewer", "users"), "only admin has users");
// invite
let r = FG.inviteUser(c, { name: "Dee", email: "Dee@Example.org", role: "fundraiser" }, now); assert.ok(r.ok && r.user.status === "invited" && r.user.email === "dee@example.org");
assert.ok(!FG.inviteUser(c, { name: "Dee2", email: "dee@example.org", role: "viewer" }, now).ok, "duplicate email"); assert.ok(!FG.inviteUser(c, { name: "", email: "x@y.org", role: "viewer" }, now).ok); assert.ok(!FG.inviteUser(c, { name: "X", email: "nope", role: "viewer" }, now).ok); assert.ok(!FG.inviteUser(c, { name: "X", email: "x@y.org", role: "boss" }, now).ok);
// sign in: invited becomes active, deactivated refused
assert.equal(FG.signInUser(c, r.user.id, now).key, "fundraiser"); assert.equal(r.user.status, "active"); assert.ok(FG.sessionAlive(c, now + 29 * 60000)); assert.ok(!FG.sessionAlive(c, now + 31 * 60000), "idle timeout");
// last admin and self rules
assert.ok(!FG.setUserRole(c, "u-ana", "viewer", "u-ana").ok, "no self-demote"); assert.ok(!FG.setUserRole(c, "u-ana", "viewer", "u-fay").ok, "last admin"); assert.ok(!FG.setUserStatus(c, "u-ana", "deactivated", "u-ana").ok); assert.ok(!FG.setUserStatus(c, "u-ana", "deactivated", "u-fay").ok); assert.ok(!FG.removeUser(c, "u-ana", "u-fay").ok);
assert.ok(FG.setUserRole(c, "u-fay", "admin", "u-ana").ok); FG.applyAccess(c); assert.ok(FG.can("admin", "users")); assert.ok(FG.setUserRole(c, "u-ana", "viewer", "u-fay").ok, "second admin allows demotion");
assert.ok(!FG.setUserStatus(c, "u-fay", "deactivated", "u-fay").ok); assert.ok(!FG.removeUser(c, "u-fay", "u-fay").ok);
// deactivate / reactivate / remove
c = A(); assert.ok(FG.setUserStatus(c, "u-vic", "deactivated", "u-ana").ok); assert.ok(!FG.signInUser(c, "u-vic", now).ok); assert.ok(FG.setUserStatus(c, "u-vic", "active", "u-ana").ok); assert.ok(FG.removeUser(c, "u-cam", "u-ana").ok); assert.equal(c.users.length, 3);
// custom roles: built-ins stay, name rules, in-use refusal, view always included
c = A(); r = FG.saveRole(c, { name: "Events lead", perms: ["tasks", "campaigns", "money"] }); assert.ok(r.ok && r.key.startsWith("r:")); FG.applyAccess(c); assert.ok(FG.can(r.key, "campaigns") && FG.can(r.key, "view") && !FG.can(r.key, "export") && !FG.can(r.key, "users"));
assert.ok(!FG.saveRole(c, { name: "admin", perms: [] }).ok, "built-in name"); assert.ok(!FG.saveRole(c, { name: "events lead", perms: [] }).ok, "duplicate name");
assert.ok(FG.inviteUser(c, { name: "Eve", email: "eve@example.org", role: r.key }, now).ok); assert.ok(!FG.deleteRole(c, r.key.slice(2)).ok, "in use"); assert.equal(FG.roleName(c, r.key), "Events lead");
assert.deepEqual(FG.permsOfRole(c, "viewer"), ["view", "money"], "built-in untouched");
// overrides: grant, deny, warnings, own key
c = A(); let o = FG.setOverride(c, "u-cam", ["export", "pii"], ["notes"], "u-ana"); assert.ok(o.ok && o.warnings.length === 2); FG.applyAccess(c); const k = FG.accessKey(c, FG.userBy(c, "u-cam")); assert.equal(k, "u:u-cam"); assert.ok(FG.can(k, "export") && FG.can(k, "pii") && !FG.can(k, "notes") && FG.can(k, "tasks"));
assert.ok(!FG.can("coordinator", "export"), "role template unchanged"); assert.ok(!FG.setOverride(c, "u-ana", [], ["users"], "u-ana").ok, "cannot override away own admin"); o = FG.setOverride(c, "u-cam", [], [], "u-ana"); FG.applyAccess(c); assert.equal(FG.accessKey(c, FG.userBy(c, "u-cam")), "coordinator");
// deactivated people get no key
FG.setOverride(c, "u-vic", ["export"], [], "u-ana"); FG.setUserStatus(c, "u-vic", "deactivated", "u-ana"); FG.applyAccess(c); assert.ok(!FG.can("u:u-vic", "export"));
// every permission has a plain-language description
for (const p of Object.keys(FG.PERMS)) assert.ok(FG.PERMS[p].length > 15, p); for (const k of FG.BUILT) for (const p of FG.permsOfRole(c, k)) assert.ok(FG.PERMS[p], k + " " + p);
console.log("access core tests passed");

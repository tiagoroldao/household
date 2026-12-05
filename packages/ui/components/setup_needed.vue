<script setup lang="ts">
/**
 * Shown instead of signing in when the app isn't set up in the household
 * hub yet: what's wrong, and the steps to fix it (from @household/kit's
 * householdSetupStatus).
 */
import { computed } from "vue";
import Button from "./button.vue";
import Card from "./card.vue";

type Setup = {
  problem:
    | { kind: "secret-missing" | "not-registered" | "wrong-secret" }
    | { kind: "hub-unreachable"; detail: string }
    | { kind: "url-mismatch"; registeredUrl: string };
  appId: string;
  appUrl: string;
  hubUrl: string;
};

const props = defineProps<{ setup: Setup; appName: string }>();

const appsPage = computed(() => `${props.setup.hubUrl}/apps`);
const title = computed(() =>
  props.setup.problem.kind === "hub-unreachable"
    ? "Can't reach the household hub"
    : `${props.appName} isn't set up yet`,
);
</script>

<template>
  <Card class="grid gap-4 p-6">
    <div class="grid gap-1">
      <h1 class="text-lg font-semibold">{{ title }}</h1>
      <p class="text-sm text-muted-foreground">
        Members sign in through the household hub, and the hub doesn't accept
        {{ appName }} yet. An admin of the household can fix it in a minute.
      </p>
    </div>

    <template v-if="setup.problem.kind === 'not-registered'">
      <p class="text-sm">The hub doesn't know this app.</p>
      <ol class="grid list-decimal gap-2 pl-5 text-sm">
        <li>
          In the hub, open
          <a :href="appsPage" class="font-medium underline">Apps</a> (as an
          admin).
        </li>
        <li>
          Add the app with this address:
          <code class="rounded bg-muted px-1 font-mono break-all">{{
            setup.appUrl
          }}</code>
        </li>
        <li>
          Put the secret the hub shows in this app's
          <code class="font-mono">.env</code> as
          <code class="font-mono">HUB_CLIENT_SECRET</code>, and restart the app.
        </li>
      </ol>
    </template>

    <template v-else-if="setup.problem.kind === 'secret-missing'">
      <p class="text-sm">
        The hub knows this app, but the app doesn't have its secret (<code
          class="font-mono"
          >HUB_CLIENT_SECRET</code
        >
        is empty).
      </p>
      <ol class="grid list-decimal gap-2 pl-5 text-sm">
        <li>
          Put the secret the hub showed when the app was added in this app's
          <code class="font-mono">.env</code> as
          <code class="font-mono">HUB_CLIENT_SECRET</code>, and restart the app.
        </li>
        <li>
          Lost it? In the hub's
          <a :href="appsPage" class="font-medium underline">Apps</a>, make a new
          secret for <span class="font-medium">{{ setup.appId }}</span>.
        </li>
      </ol>
    </template>

    <template v-else-if="setup.problem.kind === 'wrong-secret'">
      <p class="text-sm">
        The hub refuses this app's secret: it was mistyped, or a new one was
        made in the hub.
      </p>
      <ol class="grid list-decimal gap-2 pl-5 text-sm">
        <li>
          In the hub's
          <a :href="appsPage" class="font-medium underline">Apps</a>, make a new
          secret for <span class="font-medium">{{ setup.appId }}</span>.
        </li>
        <li>
          Put it in this app's <code class="font-mono">.env</code> as
          <code class="font-mono">HUB_CLIENT_SECRET</code>, and restart the app.
        </li>
      </ol>
    </template>

    <template v-else-if="setup.problem.kind === 'url-mismatch'">
      <p class="text-sm">
        The hub has this app at
        <code class="rounded bg-muted px-1 font-mono break-all">{{
          setup.problem.registeredUrl
        }}</code>, but it runs at
        <code class="rounded bg-muted px-1 font-mono break-all">{{
          setup.appUrl
        }}</code>. The hub only sends members back to the address it knows.
      </p>
      <ol class="grid list-decimal gap-2 pl-5 text-sm">
        <li>
          If the app moved: in the hub's
          <a :href="appsPage" class="font-medium underline">Apps</a>, remove it
          and add it again with its new address, then update
          <code class="font-mono">HUB_CLIENT_SECRET</code>.
        </li>
        <li>
          Otherwise, set <code class="font-mono">APP_URL</code> in this app's
          <code class="font-mono">.env</code> to the address the hub has, and
          restart the app.
        </li>
      </ol>
    </template>

    <template v-else>
      <p class="text-sm">
        The app expects the hub at
        <code class="rounded bg-muted px-1 font-mono break-all">{{
          setup.hubUrl
        }}</code>
        and got no answer<template v-if="'detail' in setup.problem">
          ({{ setup.problem.detail }})</template
        >.
      </p>
      <p class="text-sm">
        Check that the hub is running, and that
        <code class="font-mono">HUB_URL</code> in this app's
        <code class="font-mono">.env</code> is its address.
      </p>
    </template>

    <div class="flex flex-wrap gap-2">
      <Button as="a" href="/auth/login">Try again</Button>
      <Button
        v-if="setup.problem.kind !== 'hub-unreachable'"
        as="a"
        :href="appsPage"
        variant="outline"
        >Open the hub</Button
      >
    </div>
  </Card>
</template>

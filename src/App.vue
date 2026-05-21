<template>
  <div>
    <nav>
      <router-link to="/">搜索下载</router-link> |
      <router-link to="/history">历史记录</router-link>
    </nav>
    <router-view />
  </div>
</template>

<style>
nav { margin: 20px; }
</style>
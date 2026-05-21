<template>
  <div style="padding:20px">
    <h2>历史下载记录</h2>
    <button @click="loadHistory">刷新</button>
    <button @click="batchDelete">批量删除</button>
    <table border="1" cellpadding="5">
      <thead>
        <tr><th><input type="checkbox" v-model="selectAll" /></th><th>书名</th><th>作者</th><th>保存路径</th><th>下载日期</th><th>操作</th></tr>
      </thead>
      <tbody>
        <tr v-for="item in historyList" :key="item.id">
          <td><input type="checkbox" v-model="selectedIds" :value="item.id" /></td>
          <td>{{ item.title }}</td>
          <td>{{ item.author }}</td>
          <td>{{ item.filePath }}</td>
          <td>{{ new Date(item.date).toLocaleString() }}</td>
          <td><button @click="deleteOne(item.id)">删除</button></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue';

const historyList = ref([]);
const selectedIds = ref([]);
const selectAll = computed({
  get: () => selectedIds.value.length === historyList.value.length,
  set: (val) => {
    if (val) selectedIds.value = historyList.value.map(i => i.id);
    else selectedIds.value = [];
  }
});

async function loadHistory() {
  historyList.value = await window.electronAPI.getHistory();
}

async function deleteOne(id) {
  await window.electronAPI.deleteHistory(id);
  loadHistory();
}

async function batchDelete() {
  for (let id of selectedIds.value) {
    await window.electronAPI.deleteHistory(id);
  }
  loadHistory();
}

onMounted(() => {
  loadHistory();
});
</script>
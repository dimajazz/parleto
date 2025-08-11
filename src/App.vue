<template>
  <div>
    <label>xml<input type="radio" value="xml" v-model="view" /></label>
    <label>table<input type="radio" value="table" v-model="view" /> </label>
  </div>

  <div>
    <label>Group by:</label>
    <select v-model="groupBy">
      <option value="category">Category</option>
      <option value="currency">Currency</option>
      <option value="account">Account</option>
      <option value="date">Date</option>
    </select>
  </div>

  <template v-if="view === 'xml'">
    <h2>XML</h2>
    <pre> {{ xml }} </pre>
  </template>

  <template v-else>
    <h2>Grouped table</h2>
    <table>
      <thead>
        <tr class="header">
          <td v-for="header in headers" :key="header">
            {{ header }}
          </td>
        </tr>
      </thead>
      <tbody>
        <template
          v-for="([key, value], idx) in Object.entries(groupedData)"
          :key="idx"
        >
          <tr @click="groupToggle(key)" class="group">
            <td>
              <div style="display: flex; justify-content: space-between">
                <span>{{ key }}</span>
              </div>
            </td>
          </tr>

          <template v-if="!hidden.has(key)">
            <tr v-for="(row, idx) in value" :key="idx">
              <td v-for="key in headers" :key="key">
                {{ row[key] }}
              </td>
            </tr>

            <tr v-if="value.length > 1">
              <td style="text-align: right">
                <span v-if="value.length > 1">
                  total: {{ totals[key] ?? '—' }}
                </span>
              </td>
            </tr>
          </template>
        </template>
      </tbody>
    </table>
  </template>

  <table>
    <tr v-for="(item, idx) in sortedData" :key="idx">
      <td v-for="(_, key) in item" :key="key">
        <input type="text" v-model="item[key]" />
      </td>
    </tr>
  </table>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { dataGroup, toXml, useExampleData } from './utils';

const view = ref<'xml' | 'table'>('table');

type Data = {
  category: string;
  amount: string;
  currency: string;
  [key: string]: string;
};

const data = useExampleData<Data>();

// TODO: TASK → let the user also group by currency and account
const groupBy = ref<'category' | 'currency' | 'account' | 'date'>('category');

const groupedData = computed(() =>
  data.value ? dataGroup(data.value, groupBy.value) : []
);

const headers = computed(() => {
  const firstGroup = Object.values(groupedData.value)[0];
  const firstItem = firstGroup?.[0];
  return firstItem
    ? Object.keys(firstItem).filter((key) => key !== groupBy.value)
    : [];
});

const sortedData = computed(() => {
  if (!data.value) return [];
  return [...data.value].sort((a, b) => {
    const aVal = a[groupBy.value] ?? '';
    const bVal = b[groupBy.value] ?? '';
    return aVal.localeCompare(bVal);
  });
});

// TODO: TASK → avoid recomputing while user is still typing
const xmlRaw = ref('');
let xmlTimeout: ReturnType<typeof setTimeout> | null = null;

watch(
  [data, groupBy],
  ([newData, newGroup]) => {
    if (xmlTimeout) clearTimeout(xmlTimeout);
    xmlTimeout = setTimeout(() => {
      const grouped = dataGroup(newData ?? [], newGroup);
      const flattened = Object.entries(grouped).flatMap(([key, items]) =>
        items.map((item) => ({ group: key, ...item }))
      );
      xmlRaw.value = toXml(flattened);
    }, 300);
  },
  { deep: true }
);

const hidden = reactive(new Set<string>());
function groupToggle(groupKey: string) {
  hidden.has(groupKey) ? hidden.delete(groupKey) : hidden.add(groupKey);
}

const xml = xmlRaw;

// TODO: TASK → handle different currencies. Use `plnToCurrency` function to get the rates
const totals = reactive<Record<string, string>>({});

watch(groupedData, async (groups) => {
  for (const [groupKey, items] of Object.entries(groups)) {
    totals[groupKey] = '...';
    try {
      const total = await totalGet(items);
      totals[groupKey] = total;
    } catch (err) {
      console.warn(`Error calculating total for ${groupKey}:`, err);
      totals[groupKey] = '—';
    }
  }
});

async function totalGet(
  items: { amount: string | number; currency: string }[]
): Promise<string> {
  const cache = new Map<string, number>();
  let total = 0;

  for (const item of items) {
    const rawCurrency = item.currency?.toLowerCase()?.trim();
    const rawAmount =
      typeof item.amount === 'string' ? item.amount.trim() : item.amount;
    const amount = Number(rawAmount);

    if (!rawCurrency || isNaN(amount)) {
      console.warn('Skipping invalid item:', item);
      continue;
    }

    if (rawCurrency === 'pln') {
      total += amount;
    } else {
      let rateToPLN: number;

      if (cache.has(rawCurrency)) {
        rateToPLN = cache.get(rawCurrency)!;
      } else {
        const rateFromPLN = await plnToCurrency(rawCurrency);
        if (!rateFromPLN || rateFromPLN === 0) {
          console.warn(`Invalid rate for ${rawCurrency}`);
          continue;
        }
        rateToPLN = 1 / rateFromPLN;
        cache.set(rawCurrency, rateToPLN);
      }

      total += amount * rateToPLN;
    }
  }

  return `${total.toFixed(2)} PLN`;
}

// @ts-ignore
async function plnToCurrency(curr: string) {
  const normalized = curr.toLowerCase();
  if (normalized === 'pln') return 1;

  const res = await fetch(
    `http://localhost:5173/currency/pln-to-${curr.toLowerCase()}`
  );
  const text = await res.text();
  return Number(text.trim());
}
</script>

<style scoped>
pre {
  text-align: left;
}
</style>

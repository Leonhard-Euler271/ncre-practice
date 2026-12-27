/**
 * Independent excerpts for the six scenarios. Each token points to a one-based
 * blank in the matching paper. The UI treats the whole excerpt as text.
 */
export const programs: Record<number, string> = {
  1: `// 设置计数初值并点亮低有效指示灯
TIMER_LOAD = {{5}};
PORT &= ~{{12}};

// I²C 辅助函数接收含方向位的首字节
i2c_start({{10}});
i2c_write(REG_LIGHT);
i2c_restart({{11}});
read_light_and_stop();

// 采样完成后，向信号量发布事件
{{16}}(sample_ready);`,
  2: `// 行扫描表按行号 0～3 排列
CFG = {{3}};
uint8_t row[4] = {
  {{4}}, 0xD, {{5}}, 0x7
};
unsigned cols =
    (D & {{9}}) >> {{10}};
L |= {{15}};  // 熄灯

// 环形队列，下标在 0～N-1 内循环
unsigned N = {{20}};
next = (tail + 1) {{19}} N;`,
  3: `// 已包含 <stdint.h>，frame 为字节指针
unsigned off = y * {{3}} + x * 2u;
{{2}} rgb = frame[off] |
    ((uint16_t)frame[off + 1] << 8);
unsigned r = rgb >> {{11}};
unsigned g = (rgb & {{12}}) >> 5;
unsigned b = rgb & 0x1Fu;

// 向 DMA 提交整帧，计数单位为 32 位字
dma_send(frame, {{16}});`,
  4: `// 定时器与 DMA 的长度参数
const unsigned ticks = {{9}};
TIMER_R = {{10}};
assert(TIMER_R + 1u == ticks);
dma_begin(buffer, {{3}}); // 每半块字节数

// 经典 μC/OS-II，邮箱初始为空
// DMA 中断中投递已写满半块的指针
{{17}}(mailbox, filled_half);

// 在写盘任务中等待，超时参数 0
INT8U err;
void *data = {{18}}(mailbox, 0, &err);
if (err == OS_NO_ERR) {
  write_log(data, {{3}});
}`,
  5: `// 以字节数组存储，无结构体填充
uint8_t payload[12 * {{9}}];
size_t len = {{10}}(payload);
uint8_t packet[{{11}}];

// 取位段、置位、翻转
// 以下三个运算都从原始 S 开始
unsigned field = (S >> 3) & 7u;
unsigned raised = S | (1u << 4);
unsigned flipped = S ^ 0x03u;
assert(field == {{18}});
assert(raised == {{19}});
assert(flipped == {{20}});`,
  6: `// con 指向 16 位配置寄存器
{{3}} uint16_t *con = gpfcon_addr;
*con = (*con & {{4}}) | {{5}};
GPFDAT |= {{7}};  // 熄灭 LED

// 串口与任务片段
UBRDIV = {{16}};
uint8_t packet[{{14}}];
// 延时一个理想采样周期，忽略执行耗时
OSTimeDly({{18}});`,
}

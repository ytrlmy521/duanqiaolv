package com.chuangjian.api.engine.model;

import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
public class DimensionCatalog {

    private final Map<String, Dimension> dimensions;

    public DimensionCatalog() {
        Map<String, Dimension> seed = new LinkedHashMap<>();
        seed.put("D1", new Dimension("D1", "型材诚意", List.of("OVERALL"),
                List.of("可视面宽度", "玻璃面积占比", "压线宽度"),
                "优秀 85-100: 型材纤细且玻璃占比高; 良好 70-84: 比例平衡; 一般 50-69: 略显笨重; 差 0-49: 框体笨重压迫。", 0.15d));
        seed.put("D2", new Dimension("D2", "整体比例", List.of("OVERALL"),
                List.of("框玻比", "对称性", "视觉平衡"),
                "优秀 85-100: 通透均衡; 良好 70-84: 比例协调; 一般 50-69: 略失衡; 差 0-49: 比例压抑。", 0.10d));
        seed.put("D3", new Dimension("D3", "喷涂润泽", List.of("OVERALL"),
                List.of("表面均匀度", "反光质感", "橘皮纹理"),
                "优秀 85-100: 润泽均匀; 良好 70-84: 轻微纹理; 一般 50-69: 纹理可见; 差 0-49: 粗糙失真。", 0.08d));
        seed.put("D4", new Dimension("D4", "拼角工艺", List.of("CORNER"),
                List.of("胶线宽度", "阶梯错位", "缝隙连续性", "光泽"),
                "优秀 85-100: 胶线细且无阶梯; 良好 70-84: 轻微不连续; 一般 50-69: 胶线偏粗或轻微错位; 差 0-49: 明显错位和粗糙。", 0.18d));
        seed.put("D5", new Dimension("D5", "密封胶条", List.of("SEAL", "OVERALL"),
                List.of("转角饱满度", "塌陷断口", "发泡均匀度"),
                "优秀 85-100: 胶条饱满连续; 良好 70-84: 轻微不均; 一般 50-69: 局部塌陷; 差 0-49: 明显断口塌陷。", 0.14d));
        seed.put("D6", new Dimension("D6", "排水设计", List.of("DRAINAGE", "OVERALL"),
                List.of("明孔数量", "平衡盖", "外露粗糙度"),
                "优秀 85-100: 排水隐蔽且处理细致; 良好 70-84: 轻微可见; 一般 50-69: 外露明显; 差 0-49: 明孔粗糙影响观感。", 0.10d));
        seed.put("D7", new Dimension("D7", "五金品质", List.of("HARDWARE"),
                List.of("品牌识别", "倒角圆润度", "表面反光"),
                "优秀 85-100: 品牌与做工优; 良好 70-84: 做工较好; 一般 50-69: 中规中矩; 差 0-49: 粗糙廉价。", 0.12d));
        seed.put("D8", new Dimension("D8", "锁点合页", List.of("HARDWARE", "OVERALL"),
                List.of("锁点数量", "分布均匀度", "合页间隙"),
                "优秀 85-100: 分布均匀; 良好 70-84: 基本合理; 一般 50-69: 细节一般; 差 0-49: 分布与装配欠佳。", 0.07d));
        seed.put("D9", new Dimension("D9", "壁厚隔热条", List.of("SECTION"),
                List.of("壁厚估读", "隔热条宽度", "材质质感"),
                "优秀 85-100: 壁厚与隔热条表现扎实; 良好 70-84: 达标; 一般 50-69: 偏保守; 差 0-49: 细薄或质感欠佳。", 0.06d));
        this.dimensions = Map.copyOf(seed);
    }

    public List<Dimension> all() {
        return List.copyOf(dimensions.values());
    }

    public Dimension byCode(String code) {
        return dimensions.get(code);
    }
}

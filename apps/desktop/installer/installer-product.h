#pragma once

namespace installer_product {
#ifdef DSH_INSTALLER_PRODUCT_NAME
constexpr wchar_t name[] = DSH_INSTALLER_PRODUCT_NAME;
#else
constexpr wchar_t name[] = L"DeepSeek Harness";
#endif
}
